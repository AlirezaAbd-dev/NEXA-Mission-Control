use crate::{error::AppError, extractors::auth::Claims, features::mcp::service, state::AppState};
use axum::{
    extract::{Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse, Response,
    },
    Json,
};
use jsonwebtoken::{decode, DecodingKey, Validation};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{collections::HashMap, convert::Infallible, sync::Arc, time::Duration};
use tokio::sync::{mpsc, RwLock};
use tokio_stream::wrappers::ReceiverStream;
use tokio_stream::StreamExt;

#[derive(Debug, Deserialize, Default)]
pub struct McpQuery {
    pub session_id: Option<String>,
    pub token: Option<String>,
    pub api_key: Option<String>,
}

#[derive(Clone)]
struct Session {
    token: String,
    user_id: String,
    sender: mpsc::Sender<String>,
}

type SessionMap = Arc<RwLock<HashMap<String, Session>>>;

static SESSIONS: std::sync::OnceLock<SessionMap> = std::sync::OnceLock::new();

fn get_sessions() -> &'static SessionMap {
    SESSIONS.get_or_init(|| Arc::new(RwLock::new(HashMap::new())))
}

fn request_token<'a>(headers: &'a HeaderMap, query: &'a McpQuery) -> Option<&'a str> {
    headers
        .get(header::AUTHORIZATION)
        .and_then(|val| val.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
        .or(query.token.as_deref())
        .or(query.api_key.as_deref())
}

async fn authenticate(state: &AppState, token: Option<&str>) -> Result<String, AppError> {
    if let Some(token) = token {
        if token.starts_with("mc_") {
            if let Some((id, _, _)) =
                crate::features::integrations::repository::authenticate(&state.pool, token).await?
            {
                return Ok(id);
            }
        } else {
            let decoding_key = DecodingKey::from_secret(state.config.jwt_secret.as_bytes());
            if let Ok(data) = decode::<Claims>(token, &decoding_key, &Validation::default()) {
                return Ok(data.claims.sub);
            }
        }
    }

    Err(AppError::Unauthorized(
        "Provide a valid Mission Control token".into(),
    ))
}

/// GET /api/v1/mcp/sse or /mcp/sse
pub async fn sse_handler(
    State(state): State<AppState>,
    Query(query): Query<McpQuery>,
    headers: HeaderMap,
) -> Result<
    Sse<impl tokio_stream::Stream<Item = Result<Event, Infallible>> + Send + 'static>,
    AppError,
> {
    let token = request_token(&headers, &query);
    let user_id = authenticate(&state, token).await?;
    let session_id = uuid::Uuid::now_v7().to_string();
    let (sender, rx) = mpsc::channel::<String>(1);

    get_sessions().write().await.insert(
        session_id.clone(),
        Session {
            user_id,
            token: token.unwrap_or_default().to_owned(),
            sender,
        },
    );

    let sessions_cleanup = get_sessions().clone();
    let cleanup_session_id = session_id.clone();

    let relative_endpoint = format!("/api/v1/mcp/messages?session_id={}", session_id);

    // Initial endpoint event as per MCP SSE spec
    let initial_event = Event::default().event("endpoint").data(relative_endpoint);

    // Stream responses sent from message handler
    let stream = ReceiverStream::new(rx).map(|msg| Ok(Event::default().event("message").data(msg)));

    let full_stream = tokio_stream::once(Ok(initial_event)).chain(stream);

    // Wrap with guard for cleanup on drop
    let guarded_stream = GuardedStream {
        inner: Box::pin(full_stream),
        session_id: cleanup_session_id,
        sessions: sessions_cleanup,
    };

    Ok(Sse::new(guarded_stream).keep_alive(
        KeepAlive::new()
            .interval(Duration::from_secs(15))
            .text("keep-alive"),
    ))
}

struct GuardedStream<S> {
    inner: std::pin::Pin<Box<S>>,
    session_id: String,
    sessions: SessionMap,
}

impl<S> tokio_stream::Stream for GuardedStream<S>
where
    S: tokio_stream::Stream<Item = Result<Event, Infallible>> + Send,
{
    type Item = Result<Event, Infallible>;

    fn poll_next(
        mut self: std::pin::Pin<&mut Self>,
        cx: &mut std::task::Context<'_>,
    ) -> std::task::Poll<Option<Self::Item>> {
        self.inner.as_mut().poll_next(cx)
    }
}

impl<S> Drop for GuardedStream<S> {
    fn drop(&mut self) {
        let sid = self.session_id.clone();
        let sessions = self.sessions.clone();
        tokio::spawn(async move {
            let mut map = sessions.write().await;
            map.remove(&sid);
        });
    }
}

/// POST /api/v1/mcp/messages
pub async fn messages_handler(
    State(state): State<AppState>,
    Query(query): Query<McpQuery>,
    headers: HeaderMap,
    Json(payload): Json<Value>,
) -> Result<Response, AppError> {
    let session_id = query
        .session_id
        .clone()
        .or_else(|| {
            payload
                .get("session_id")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
        })
        .ok_or_else(|| AppError::Validation("Missing session_id parameter".into()))?;

    let session = get_sessions()
        .read()
        .await
        .get(&session_id)
        .cloned()
        .ok_or_else(|| AppError::NotFound("MCP session not found".into()))?;
    let token = request_token(&headers, &query).or(Some(session.token.as_str()));
    let user_id = authenticate(&state, token).await?;
    if session.user_id != user_id {
        return Err(AppError::Forbidden(
            "MCP session belongs to a different user".into(),
        ));
    }

    let Some(req_id) = payload.get("id").cloned() else {
        return Ok(StatusCode::ACCEPTED.into_response());
    };
    let method = payload
        .get("method")
        .and_then(|m| m.as_str())
        .unwrap_or_default();
    let params = payload.get("params").cloned().unwrap_or(json!({}));
    let permit = session.sender.try_reserve().map_err(|error| match error {
        mpsc::error::TrySendError::Full(_) => AppError::TooManyRequests,
        mpsc::error::TrySendError::Closed(_) => AppError::NotFound("MCP session closed".into()),
    })?;
    let response_result = service::handle_request(&state, &user_id, method, &params).await;

    let json_rpc_resp = match response_result {
        Ok(result) => json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": result
        }),
        Err(err) => json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {
                "code": -32603,
                "message": err.to_string()
            }
        }),
    };

    let msg =
        serde_json::to_string(&json_rpc_resp).map_err(|e| AppError::Internal(e.to_string()))?;
    permit.send(msg);

    Ok(StatusCode::ACCEPTED.into_response())
}

/// Direct JSON-RPC (Streamable HTTP) or Discovery Handler
/// POST /api/v1/mcp or /mcp (Direct JSON-RPC)
/// GET  /api/v1/mcp or /mcp (Discovery / SSE Upgrade)
pub async fn direct_handler(
    State(state): State<AppState>,
    Query(query): Query<McpQuery>,
    headers: HeaderMap,
    method: axum::http::Method,
    body: Option<Json<Value>>,
) -> Result<Response, AppError> {
    if method == axum::http::Method::GET {
        // If client requested SSE stream, upgrade to SSE
        if let Some(accept) = headers.get(header::ACCEPT).and_then(|v| v.to_str().ok()) {
            if accept.contains("text/event-stream") {
                return Ok(sse_handler(State(state), Query(query), headers)
                    .await?
                    .into_response());
            }
        }

        // Otherwise return discovery metadata
        let mut resp = Json(json!({
            "status": "ok",
            "protocol": "mcp",
            "version": "2024-11-05",
            "serverInfo": {
                "name": "nexa-mission-control",
                "version": "1.0.0"
            },
            "capabilities": {
                "tools": {}
            },
            "endpoints": {
                "sse": "/api/v1/mcp/sse",
                "messages": "/api/v1/mcp/messages",
                "direct": "/api/v1/mcp"
            }
        }))
        .into_response();
        resp.headers_mut().insert(
            header::HeaderName::from_static("mcp-protocol-version"),
            header::HeaderValue::from_static("2024-11-05"),
        );
        return Ok(resp);
    }

    // Direct JSON-RPC POST (Streamable HTTP)
    let payload = body
        .map(|b| b.0)
        .ok_or_else(|| AppError::Validation("Missing JSON-RPC payload".into()))?;

    let user_id = authenticate(&state, request_token(&headers, &query)).await?;

    let id = payload.get("id").cloned();
    let req_method = payload
        .get("method")
        .and_then(|m| m.as_str())
        .unwrap_or_default();
    let params = payload.get("params").cloned().unwrap_or(json!({}));

    let response_result = service::handle_request(&state, &user_id, req_method, &params).await;

    if id.is_none() {
        return Ok(StatusCode::ACCEPTED.into_response());
    }

    let req_id = id.unwrap_or(Value::Null);

    let json_rpc_resp = match response_result {
        Ok(result) => json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "result": result
        }),
        Err(err) => json!({
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {
                "code": -32603,
                "message": err.to_string()
            }
        }),
    };

    let mut resp = Json(json_rpc_resp).into_response();
    resp.headers_mut().insert(
        header::HeaderName::from_static("mcp-protocol-version"),
        header::HeaderValue::from_static("2024-11-05"),
    );
    Ok(resp)
}
