use serde::{Deserialize, Serialize};
use serde_json::Value;

const DEFAULT_MODEL: &str = "fal-ai/bytedance/seedance-2.0";

fn model() -> String {
    std::env::var("SEEDANCE_MODEL").unwrap_or_else(|_| DEFAULT_MODEL.to_string())
}

fn auth() -> Result<String, String> {
    let key = std::env::var("FAL_KEY")
        .map_err(|_| "FAL_KEY environment variable is not set".to_string())?;
    Ok(format!("Key {key}"))
}

#[derive(Serialize)]
struct SubmitBody {
    prompt: String,
    image_urls: Vec<String>,
}

#[derive(Deserialize)]
struct SubmitResponse {
    request_id: String,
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
) -> Result<String, String> {
    let client = reqwest::Client::new();
    let response = client
        .post(format!("https://queue.fal.run/{}", model()))
        .header("Authorization", auth()?)
        .json(&SubmitBody {
            prompt,
            image_urls: images,
        })
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("{status}: {text}"));
    }
    let parsed: SubmitResponse =
        serde_json::from_str(&text).map_err(|e| format!("{e}: {text}"))?;
    Ok(parsed.request_id)
}

#[tauri::command]
pub async fn query_generation(generation_id: String) -> Result<GenerationStatus, String> {
    let client = reqwest::Client::new();
    let base = format!(
        "https://queue.fal.run/{}/requests/{}",
        model(),
        generation_id
    );
    let authorization = auth()?;
    let response = client
        .get(format!("{base}/status"))
        .header("Authorization", &authorization)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let text = response.text().await.map_err(|e| e.to_string())?;
    let value: Value = serde_json::from_str(&text).map_err(|e| format!("{e}: {text}"))?;
    let status = value
        .get("status")
        .and_then(|s| s.as_str())
        .unwrap_or("UNKNOWN")
        .to_string();

    if status != "COMPLETED" {
        return Ok(GenerationStatus {
            status,
            video_url: None,
        });
    }

    let result = client
        .get(&base)
        .header("Authorization", &authorization)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let body = result.text().await.map_err(|e| e.to_string())?;
    let output: Value = serde_json::from_str(&body).map_err(|e| format!("{e}: {body}"))?;
    let video_url = output
        .get("video")
        .and_then(|v| v.get("url"))
        .and_then(|u| u.as_str())
        .map(|u| u.to_string());
    Ok(GenerationStatus { status, video_url })
}
