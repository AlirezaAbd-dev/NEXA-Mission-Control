use crate::{extractors::auth::AuthUser, state::AppState};
use axum::{
    extract::{
        ws::{Message, WebSocket},
        FromRequestParts,
    },
    http::{header, Request},
};
use std::time::Duration;

#[derive(serde::Deserialize)]
struct SocketAuth {
    token: String,
    #[serde(default)]
    heartbeat: bool,
}

async fn send_frame(socket: &mut WebSocket, message: Message) -> bool {
    matches!(
        tokio::time::timeout(Duration::from_secs(5), socket.send(message)).await,
        Ok(Ok(()))
    )
}

pub async fn connect(s: AppState, mut socket: WebSocket) {
    // Authenticate in the first frame, keeping credentials out of URLs/access logs.
    let credentials = match tokio::time::timeout(Duration::from_secs(5), socket.recv()).await {
        Ok(Some(Ok(Message::Text(text)))) => serde_json::from_str::<SocketAuth>(&text).ok(),
        _ => None,
    };
    let Some(credentials) = credentials else {
        send_frame(&mut socket, Message::Close(None)).await;
        return;
    };
    let Ok(req) = Request::builder()
        .header(
            header::AUTHORIZATION,
            format!("Bearer {}", credentials.token),
        )
        .body(())
    else {
        return;
    };
    let (mut parts, _) = req.into_parts();
    let Ok(auth) = AuthUser::from_request_parts(&mut parts, &s).await else {
        send_frame(&mut socket, Message::Close(None)).await;
        return;
    };
    let mut events = s.changes.subscribe();
    let connected = if credentials.heartbeat {
        r#"{"kind":"connected","heartbeat":true}"#
    } else {
        r#"{"kind":"connected"}"#
    };
    if !send_frame(&mut socket, Message::Text(connected.into())).await {
        return;
    }
    let mut heartbeat = tokio::time::interval(Duration::from_secs(25));
    heartbeat.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    loop {
        tokio::select! {
            frame = socket.recv() => match frame {
                Some(Ok(Message::Close(_))) | None | Some(Err(_)) => break,
                _ => {}
            },
            _ = heartbeat.tick() => {
                // Revalidate expired JWTs and revoked PATs.
                if AuthUser::from_request_parts(&mut parts, &s).await.is_err() {
                    break;
                }
                // Legacy clients use protocol pings, which are invisible to browser JavaScript.
                let frame = if credentials.heartbeat {
                    Message::Text(r#"{"kind":"heartbeat"}"#.into())
                } else {
                    Message::Ping(Vec::new().into())
                };
                if !send_frame(&mut socket, frame).await {
                    return;
                }
            },
            event = events.recv() => {
                let change = match event {
                    Ok(change) => change,
                    Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => super::Change {
                        project_id: None,
                        user_id: Some(auth.id.clone()),
                        kind: "resync".into(),
                    },
                    Err(_) => break,
                };
                // Check current project membership for every event.
                let visible = if matches!(change.kind.as_str(), "permissions_changed" | "workspace_changed") {
                    true
                } else if let Some(project) = &change.project_id {
                    super::repository::allowed(&s.pool, project, &auth.id).await
                } else {
                    change.user_id.as_deref() == Some(auth.id.as_str())
                };
                if visible {
                    if let Ok(json) = serde_json::to_string(&change) {
                        if !send_frame(&mut socket, Message::Text(json.into())).await {
                            return;
                        }
                    }
                }
            }
        }
    }
    send_frame(&mut socket, Message::Close(None)).await;
}
