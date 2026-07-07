use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

const OPENROUTER_URL: &str = "https://openrouter.ai/api/v1/videos";
const OPENROUTER_MODEL: &str = "bytedance/seedance-2.0";
const ARK_URL: &str = "https://ark.ap-southeast.bytepluses.com/api/v3/contents/generations/tasks";
const ARK_MODEL: &str = "dreamina-seedance-2-0-260128";

fn model(default: &str) -> String {
    std::env::var("SEEDANCE_MODEL").unwrap_or_else(|_| default.to_string())
}

fn auth(var: &str) -> Result<String, String> {
    let key = std::env::var(var)
        .map_err(|_| format!("{var} environment variable is not set"))?;
    Ok(format!("Bearer {key}"))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GenerationStatus {
    pub status: String,
    pub video_url: Option<String>,
}

async fn post_json(url: &str, auth: String, body: &Value) -> Result<Value, String> {
    let client = reqwest::Client::new();
    let response = client
        .post(url)
        .header("Authorization", auth)
        .json(body)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("{status}: {text}"));
    }
    serde_json::from_str(&text).map_err(|e| format!("{e}: {text}"))
}

async fn get_json(url: &str, auth: String) -> Result<Value, String> {
    let client = reqwest::Client::new();
    let response = client
        .get(url)
        .header("Authorization", auth)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let status = response.status();
    let text = response.text().await.map_err(|e| e.to_string())?;
    if !status.is_success() {
        return Err(format!("{status}: {text}"));
    }
    serde_json::from_str(&text).map_err(|e| format!("{e}: {text}"))
}

fn job_id(value: &Value) -> Result<String, String> {
    value
        .get("id")
        .and_then(|id| id.as_str())
        .map(|id| id.to_string())
        .ok_or(format!("no job id in response: {value}"))
}

async fn submit_openrouter(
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
    let resolution = match resolution.as_str() {
        "2k" => "2K".to_string(),
        "4k" => "4K".to_string(),
        other => other.to_string(),
    };
    let mut body = json!({
        "model": model(OPENROUTER_MODEL),
        "prompt": prompt,
        "duration": duration,
        "aspect_ratio": ratio,
        "resolution": resolution,
        "generate_audio": true
    });
    if !references.is_empty() {
        body["input_references"] = Value::Array(references);
    }
    let value = post_json(OPENROUTER_URL, auth("OPENROUTER_API_KEY")?, &body).await?;
    job_id(&value)
}

async fn submit_byteplus(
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
        "model": model(ARK_MODEL),
        "content": content,
        "ratio": ratio,
        "resolution": resolution.to_lowercase(),
        "duration": duration,
        "generate_audio": true
    });
    let value = post_json(ARK_URL, auth("ARK_API_KEY")?, &body).await?;
    job_id(&value)
}

async fn query_openrouter(generation_id: String) -> Result<GenerationStatus, String> {
    let value = get_json(
        &format!("{OPENROUTER_URL}/{generation_id}"),
        auth("OPENROUTER_API_KEY")?,
    )
    .await?;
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

async fn query_byteplus(generation_id: String) -> Result<GenerationStatus, String> {
    let value = get_json(&format!("{ARK_URL}/{generation_id}"), auth("ARK_API_KEY")?).await?;
    let status = value
        .get("status")
        .and_then(|s| s.as_str())
        .unwrap_or("unknown")
        .to_string();
    let video_url = value
        .get("content")
        .and_then(|c| c.get("video_url"))
        .and_then(|u| u.as_str())
        .map(|u| u.to_string());
    Ok(GenerationStatus { status, video_url })
}

#[tauri::command]
pub async fn submit_generation(
    prompt: String,
    images: Vec<String>,
    duration: u32,
    ratio: String,
    resolution: String,
    provider: String,
) -> Result<String, String> {
    match provider.as_str() {
        "byteplus" => submit_byteplus(prompt, images, duration, ratio, resolution).await,
        _ => submit_openrouter(prompt, images, duration, ratio, resolution).await,
    }
}

#[tauri::command]
pub async fn query_generation(
    generation_id: String,
    provider: String,
) -> Result<GenerationStatus, String> {
    match provider.as_str() {
        "byteplus" => query_byteplus(generation_id).await,
        _ => query_openrouter(generation_id).await,
    }
}
