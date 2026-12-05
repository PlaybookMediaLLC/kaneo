package app.kaneo.quills.widget

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import app.kaneo.quills.QuillsConfiguration
import app.kaneo.quills.QuillsWidgetPage
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Jetpack Compose view embedding Kaneo's Quills AI Support Agent in an ephemeral Android WebView.
 * Opens external links via the OS browser (`ACTION_VIEW`) and bridges identity & unread events.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun QuillsSupportView(
  configuration: QuillsConfiguration,
  modifier: Modifier = Modifier,
  theme: String = "auto",
  identityToken: (suspend () -> String?)? = null,
  onUnreadChange: ((Int) -> Unit)? = null,
  onEvent: ((type: String, payload: Any?) -> Unit)? = null,
  onClose: (() -> Unit)? = null,
) {
  val scope = rememberCoroutineScope()
  AndroidView(
    modifier = modifier.fillMaxSize(),
    factory = { context ->
      WebView(context).apply {
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.cacheMode = WebSettings.LOAD_NO_CACHE
        val bridge = object {
          @JavascriptInterface
          fun postMessage(raw: String) {
            val obj = runCatching { JSONObject(raw) }.getOrNull() ?: return
            val type = obj.optString("type")
            val payload = obj.opt("payload")
            post {
              when (type) {
                "ready" -> {
                  if (identityToken != null && configuration.isTrustedWebViewUrl(url)) {
                    scope.launch {
                      val token = runCatching { identityToken() }.getOrNull()
                      if (configuration.isTrustedWebViewUrl(url)) {
                        evaluateJavascript(QuillsWidgetPage.identifyScript(token), null)
                      }
                    }
                  }
                }
                "unread" -> {
                  val count = (payload as? JSONObject)?.optInt("count", -1) ?: -1
                  if (count >= 0) onUnreadChange?.invoke(count)
                }
                "close" -> onClose?.invoke()
              }
              onEvent?.invoke(type, payload)
            }
          }
        }
        addJavascriptInterface(bridge, QuillsWidgetPage.INTERFACE_NAME)
        webViewClient = object : WebViewClient() {
          override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
            val url = request?.url ?: return false
            val target = url.toString()
            if (configuration.isTrustedWebViewUrl(target)) return false
            if (url.scheme == "https" || url.scheme == "http" || url.scheme == "mailto") {
              context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target)))
            }
            return true
          }
        }
        loadDataWithBaseURL(
          configuration.webViewBaseUrl,
          QuillsWidgetPage.html(configuration, theme),
          "text/html",
          "utf-8",
          null,
        )
      }
    },
  )
}
