use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const VIDEOS_URL: &str = "https://openrouter.ai/api/v1/videos";
const DEFAULT_MODEL: &str = "bytedance/seedance-2.0";

fn model() -> String {
    std::env::var("SEEDANCE_MODEL").unwrap_or_else(|_| DEFAULT_MODEL.to_string())
}

fn auth() -> Result<String, String> {
    let key = std::env::var("OPENROUTER_API_KEY")
        .map_err(|_| "OPENROUTER_API_KEY environment variable is not set".to_string())?;
    Ok(format!("Bearer {key}"))
}

fn normalize_resolution(resolution: &str) -> String {
    match resolution {
        "2k" => "2K".to_string(),
        "4k" => "4K".to_string(),
        other => other.to_string(),
    }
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
    let references: Vec<Value> = images
        .iter()
        .map(|url| {
            json!({
                "type": "image_url",
                "image_url": { "url": url }
            })
        })
        .collect();
    let mut body = json!({
        "model": model(),
        "prompt": prompt,
        "duration": duration,
        "aspect_ratio": ratio,
        "resolution": normalize_resolution(&resolution),
        "generate_audio": true
    });
    if !references.is_empty() {
        body["input_references"] = Value::Array(references);
    }

    let client = reqwest::Client::new();
    let response = client
        .post(VIDEOS_URL)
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
        .ok_or(format!("no job id in response: {text}"))
}

#[tauri::command]
pub async fn query_generation(generation_id: String) -> Result<GenerationStatus, String> {
    let client = reqwest::Client::new();
    let response = client
        .get(format!("{VIDEOS_URL}/{generation_id}"))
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
    let job_status = value
        .get("status")
        .and_then(|s| s.as_str())
        .unwrap_or("unknown");
    let mapped = match job_status {
        "pending" => "queued",
        "in_progress" => "running",
        "completed" => "succeeded",
        _ => "failed",
    };
    let video_url = value
        .get("unsigned_urls")
        .and_then(|urls| urls.get(0))
        .and_then(|url| url.as_str())
        .map(|url| url.to_string());
    Ok(GenerationStatus {
        status: mapped.to_string(),
        video_url,
    })
}
