use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const TASKS_URL: &str = "https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks";
const DEFAULT_MODEL: &str = "dreamina-seedance-2-0-260128";

fn model() -> String {
    std::env::var("SEEDANCE_MODEL").unwrap_or_else(|_| DEFAULT_MODEL.to_string())
}

fn auth() -> Result<String, String> {
    let key = std::env::var("ARK_API_KEY")
        .map_err(|_| "ARK_API_KEY environment variable is not set".to_string())?;
    Ok(format!("Bearer {key}"))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GenerationStatus {
    pub status: String,
    pub video_url: Option<String>,
}

#[tauri::command]
pub async fn submit_generation(
    prompt: String,
    images: Vec<String>,
    duration: u32,
    ratio: String,
    resolution: String,
) -> Result<String, String> {
    let mut content = vec![json!({ "type": "text", "text": prompt })];
    for url in images {
        content.push(json!({
            "type": "image_url",
            "image_url": { "url": url },
            "role": "reference_image"
        }));
    }
    let body = json!({
        "model": model(),
        "content": content,
        "ratio": ratio,
        "resolution": resolution,
        "duration": duration,
        "generate_audio": true
    });

    let client = reqwest::Client::new();
    let response = client
        .post(TASKS_URL)
        .header("Authorization", auth()?)
        .json(&body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("{status}: {text}"));
    }
    let value: Value = serde_json::from_str(&text).map_err(|e| format!("{e}: {text}"))?;
    value
        .get("id")
        .and_then(|id| id.as_str())
        .map(|id| id.to_string())
        .ok_or(format!("no task id in response: {text}"))
}

#[tauri::command]
pub async fn query_generation(generation_id: String) -> Result<GenerationStatus, String> {
    let client = reqwest::Client::new();
    let response = client
        .get(format!("{TASKS_URL}/{generation_id}"))
        .header("Authorization", auth()?)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("{status}: {text}"));
    }
    let value: Value = serde_json::from_str(&text).map_err(|e| format!("{e}: {text}"))?;
    let task_status = value
        .get("status")
        .and_then(|s| s.as_str())
        .unwrap_or("unknown")
        .to_string();
    let video_url = value
        .get("content")
        .and_then(|c| c.get("video_url"))
        .and_then(|u| u.as_str())
        .map(|u| u.to_string());
    Ok(GenerationStatus {
        status: task_status,
        video_url,
    })
}
