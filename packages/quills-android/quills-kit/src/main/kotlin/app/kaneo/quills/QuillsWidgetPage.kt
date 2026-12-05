package app.kaneo.quills

import org.json.JSONArray
import org.json.JSONObject

/**
 * Generates the self-contained HTML page loaded into Android `WebView` with
 * `loadDataWithBaseURL(config.webViewBaseUrl, html, "text/html", "utf-8", null)`.
 * Posts events to the `@JavascriptInterface` object named `QuillsAndroid`.
 */
object QuillsWidgetPage {
  const val INTERFACE_NAME = "QuillsAndroid"

  private val EVENTS = listOf(
    "ready", "open", "close", "identify", "unread", "presence", "statechange",
    "email-submitted", "conversation:started", "message:sent", "agent:handoff",
    "post:created", "vote", "comment:created", "announcement", "error",
  )

  fun html(configuration: QuillsConfiguration, theme: String = "auto"): String {
    val init = JSONObject().apply {
      put("container", "#quills")
      put("announcements", "none")
      put("mode", configuration.mode.wireValue)
      put("initialView", if (configuration.mode == QuillsMode.SUPPORT) "chat" else "home")
      put("theme", theme)
      configuration.locale?.let { put("locale", it) }
      configuration.baseUrl?.let { put("baseUrl", it.trimEnd('/')) }
    }
    val scriptSrc = escapeAttr(configuration.sdkScriptUrl)
    return """
      <!doctype html>
      <html><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
      <style>html,body,#quills{margin:0;padding:0;height:100%;background:transparent}</style>
      </head><body><div id="quills"></div>
      <script src="$scriptSrc"></script>
      <script>(function(){
        var bridge=window.$INTERFACE_NAME;
        function send(t,p){if(bridge&&bridge.postMessage)bridge.postMessage(JSON.stringify({type:t,payload:p===undefined?null:p}));}
        if(typeof window.Quills!=="function")return send("error",{code:"sdk_unavailable",message:"Widget script failed to load"});
        ${safeJson(JSONArray(EVENTS).toString())}.forEach(function(n){window.Quills("on",n,function(p){send(n,p);});});
        window.quillsAndroid={
          identify:function(t){window.Quills("identify",t?{ssoToken:t}:undefined);},
          open:function(o){window.Quills("open",o);},
          setTheme:function(v){window.Quills("setTheme",v);},
          setLocale:function(v){window.Quills("setLocale",v);},
          metadata:function(p){window.Quills("metadata",p);},
          logout:function(c){if(c)window.Quills("destroy",{clearConversationData:true});else window.Quills("logout");}
        };
        window.Quills("init",${safeJson(init.toString())});
      })();</script></body></html>
    """.trimIndent()
  }

  fun identifyScript(token: String?): String =
    "window.quillsAndroid&&window.quillsAndroid.identify(${if (token == null) "null" else safeJson(JSONObject.quote(token))});"

  fun openChatScript(): String =
    """window.quillsAndroid&&window.quillsAndroid.open({"view":"chat"});"""

  private fun safeJson(raw: String): String = raw
    .replace("<", "\\u003c")
    .replace(">", "\\u003e")
    .replace("&", "\\u0026")
    .replace("\u2028", "\\u2028")
    .replace("\u2029", "\\u2029")

  private fun escapeAttr(raw: String): String = raw
    .replace("&", "&amp;")
    .replace("\"", "&quot;")
    .replace("<", "&lt;")
    .replace(">", "&gt;")
}
