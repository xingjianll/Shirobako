use std::sync::{Arc, Mutex};
use std::time::Duration;

use crate::generation;
use crate::store::{flush_now, mark, AppState, Dirty, Store};

const POLL_INTERVAL_SECS: u64 = 15;

fn map_status(ark: &str) -> &'static str {
    match ark {
        "succeeded" => "completed",
        "running" => "running",
        "queued" => "submitted",
        _ => "failed",
    }
}

fn is_pending(status: &str) -> bool {
    matches!(status, "submitted" | "running")
}

pub fn spawn(arc: Arc<Mutex<Option<Store>>>) {
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(POLL_INTERVAL_SECS)).await;
            let pending: Vec<(String, String, String)> = {
                let guard = arc.lock().unwrap();
                let Some(store) = guard.as_ref() else {
                    continue;
                };
                store
                    .project
                    .tasks
                    .values()
                    .filter(|task| is_pending(&task.status))
                    .map(|task| {
                        (
                            task.id.clone(),
                            task.generation_id.clone(),
                            task.provider.clone(),
                        )
                    })
                    .collect()
            };

            let mut changed = false;
            for (task_id, generation_id, provider) in pending {
                let Ok(status) = generation::query_generation(generation_id, provider).await
                else {
                    continue;
                };
                let mapped = map_status(&status.status);
                let video = status.video_url.unwrap_or_default();

                let mut guard = arc.lock().unwrap();
                let Some(store) = guard.as_mut() else {
                    continue;
                };
                let mut updated = false;
                if let Some(task) = store.project.tasks.get_mut(&task_id) {
                    if task.status != mapped
                        || (!video.is_empty() && task.video_url != video)
                    {
                        task.status = mapped.to_string();
                        if !video.is_empty() {
                            task.video_url = video;
                        }
                        updated = true;
                    }
                }
                if updated {
                    mark(store, Dirty::Task(task_id));
                    changed = true;
                }
            }

            if changed {
                flush_now(&AppState(arc.clone()));
            }
        }
    });
}
