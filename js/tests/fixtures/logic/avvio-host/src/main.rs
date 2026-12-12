//! Local single-page fixture for the proposed XML response to source/main.
use axum::{
    extract::State,
    http::StatusCode,
    response::Html,
    routing::{get, post},
    Json, Router,
};
use quick_xml::{events::BytesText, Writer};
use serde_json::{json, Value};
use std::{env, fs, io, sync::Arc};
use tokio::net::TcpListener;

const LOGIC_URL: &str = "/avvio-logic.js";
const LOGIC: &str = include_str!("../../avvio-logic.js");
const HTML: &str = include_str!("../bootstrap.html");

fn source_recipe(method: &str) -> io::Result<String> {
    let mut writer = Writer::new_with_indent(Vec::new(), b' ', 2);
    writer
        .create_element("gramlot")
        .write_inner_content(|doc| {
            if method == "main" {
                doc.create_element("resources")
                    .write_inner_content(|resources| {
                        resources
                            .create_element("js")
                            .with_attribute(("url", LOGIC_URL))
                            .write_empty()?;
                        Ok(())
                    })?;
                doc.create_element("data").write_inner_content(|data| {
                    data.create_element("base")
                        .write_text_content(BytesText::new("ok"))?;
                    Ok(())
                })?;
            }
            doc.create_element("main").write_inner_content(|main| {
                if method == "details" {
                    main.create_element("span")
                        .with_attribute(("id", "details"))
                        .write_text_content(BytesText::new("^pronto"))?;
                    return Ok(());
                }
                main.create_element("div")
                    .with_attribute(("id", "pronto"))
                    .write_text_content(BytesText::new("^pronto"))?;
                main.create_element("dataFormula")
                    .with_attributes([
                        ("result_path", "pronto"),
                        ("func", "prepara"),
                        ("base", "=base"),
                        ("_init", "true::B"),
                    ])
                    .write_empty()?;
                Ok(())
            })?;
            Ok(())
        })?;
    String::from_utf8(writer.into_inner()).map_err(io::Error::other)
}

async fn source_response(
    State(exported_main): State<Option<Arc<str>>>,
    Json(request): Json<Value>,
) -> Result<Json<Value>, StatusCode> {
    let id = request["id"].as_str().ok_or(StatusCode::BAD_REQUEST)?;
    let method = request["name"].as_str().ok_or(StatusCode::BAD_REQUEST)?;
    if request["pageId"] != "avvio"
        || request["contentType"] != "source"
        || !matches!(method, "main" | "details")
    {
        return Err(StatusCode::BAD_REQUEST);
    }
    let recipe = match (method, exported_main.as_deref()) {
        ("main", Some(xml)) => xml.to_owned(),
        _ => source_recipe(method).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?,
    };
    Ok(Json(json!({
        "id": id, "contentType": "source",
        "sourceFormat": "xml", "value": recipe
    })))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut paths = env::args_os().skip(1);
    let runtime_path = paths.next().ok_or("pass the browser runtime path")?;
    let exported_main = paths
        .next()
        .map(fs::read_to_string)
        .transpose()?
        .map(Arc::<str>::from);
    let runtime = fs::read_to_string(runtime_path)?;
    let descriptors = json!({"css": [], "js": [{"url": LOGIC_URL, "group": null}]});
    let html = HTML.replace("__GRAMLOT_RESOURCES__", &descriptors.to_string());
    let js_headers = [("content-type", "text/javascript; charset=utf-8")];
    let app = Router::new()
        .route("/", get(move || async move { Html(html) }))
        .route(
            "/gramlot.js",
            get(move || async move { (js_headers, runtime) }),
        )
        .route(LOGIC_URL, get(move || async move { (js_headers, LOGIC) }))
        .route("/gramlot/rpc", post(source_response))
        .route("/gramlot/close", post(|| async { StatusCode::NO_CONTENT }))
        .with_state(exported_main);
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    println!("http://{}", listener.local_addr()?);
    axum::serve(listener, app).await?;
    Ok(())
}
