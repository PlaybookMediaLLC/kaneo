package app.kaneo.quills

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.net.URLEncoder
import java.util.UUID

class QuillsHttpException(
  val status: Int,
  override val message: String,
  val code: String? = null,
) : IOException(message)

/**
 * Coroutine-based Kotlin client for Kaneo's Quills AI Support Agent & widget API.
 * Keeps bearer tokens in memory only, solves SHA-256 PoW anti-spam challenges transparently,
 * and revokes the active bearer session server-side on `signOut()`.
 */
class QuillsClient(
  val configuration: QuillsConfiguration,
  private val identityToken: (suspend () -> String?)? = null,
) {
  @Volatile private var sessionToken: String? = null
  @Volatile private var anonymousToken: String? = null

  suspend fun signOut() {
    val active = sessionToken
    sessionToken = null
    anonymousToken = null
    if (active != null) {
      runCatching { request("DELETE", "/widget/session", bearer = active) }
    }
  }

  suspend fun unreadCount(): Int =
    call("GET", "/widget/unread").optInt("unreadCount", 0)

  suspend fun startConversation(
    content: String,
    subject: String? = null,
    metadata: Map<String, String> = emptyMap(),
    idempotencyKey: String = "msg-${UUID.randomUUID().toString().replace("-", "")}",
  ): JSONObject {
    val body = JSONObject().apply {
      put("content", content)
      if (subject != null) put("subject", subject)
      put("idempotencyKey", idempotencyKey)
      val merged = configuration.defaultMetadata + metadata
      if (merged.isNotEmpty()) put("metadata", JSONObject(merged))
    }
    return call("POST", "/widget/conversations", body)
  }

  suspend fun sendMessage(
    conversationId: String,
    content: String,
    metadata: Map<String, String> = emptyMap(),
    idempotencyKey: String = "msg-${UUID.randomUUID().toString().replace("-", "")}",
  ): JSONObject {
    val body = JSONObject().apply {
      put("content", content)
      put("idempotencyKey", idempotencyKey)
      val merged = configuration.defaultMetadata + metadata
      if (merged.isNotEmpty()) put("metadata", JSONObject(merged))
    }
    return call("POST", "/widget/conversations/${encode(conversationId)}/messages", body)
  }

  suspend fun handoffConversation(conversationId: String): JSONObject =
    call("POST", "/widget/conversations/${encode(conversationId)}/handoff")

  suspend fun askHelpCenter(question: String): JSONObject =
    call("POST", "/widget/kb-ask", JSONObject().put("question", question))

  suspend fun helpCenterAnswer(runId: String): JSONObject =
    call("GET", "/widget/kb-ask/${encode(runId)}")

  suspend fun teamPresence(): JSONObject =
    request("GET", "/widget/presence")

  private suspend fun ensureSession(): String {
    sessionToken?.let { return it }
    val sso = identityToken?.invoke()
    if (!sso.isNullOrBlank()) {
      val body = JSONObject().put("ssoToken", sso)
      anonymousToken?.let { body.put("previousToken", it) }
      val res = request("POST", "/widget/identify", body, bearer = anonymousToken)
      val token = res.getString("sessionToken")
      anonymousToken = null
      sessionToken = token
      return token
    }
    val anon = request("POST", "/widget/anonymous-session")
    val token = anon.getString("sessionToken")
    anonymousToken = token
    sessionToken = token
    return token
  }

  private suspend fun call(method: String, route: String, body: JSONObject? = null): JSONObject {
    val token = ensureSession()
    return try {
      request(method, route, body, bearer = token)
    } catch (err: QuillsHttpException) {
      if (err.status != 401) throw err
      sessionToken = null
      request(method, route, body, bearer = ensureSession())
    }
  }

  private suspend fun request(
    method: String,
    route: String,
    body: JSONObject? = null,
    bearer: String? = null,
    extraHeaders: Map<String, String> = emptyMap(),
    isChallengeRetry: Boolean = false,
  ): JSONObject = withContext(Dispatchers.IO) {
    val urlStr = if (configuration.baseUrl != null && route.startsWith("/widget/")) {
      configuration.baseUrl.trimEnd('/') + route.removePrefix("/widget")
    } else {
      configuration.apiBase + route
    }
    val conn = (URI(urlStr).toURL().openConnection() as HttpURLConnection).apply {
      requestMethod = method
      connectTimeout = 15_000
      readTimeout = 30_000
      setRequestProperty("Accept", "application/json")
      if (bearer != null) setRequestProperty("Authorization", "Bearer $bearer")
      for ((k, v) in extraHeaders) setRequestProperty(k, v)
      if (body != null) {
        doOutput = true
        setRequestProperty("Content-Type", "application/json; charset=utf-8")
        outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
      }
    }
    val status = conn.responseCode
    val stream = if (status in 200..299) conn.inputStream else conn.errorStream
    val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
    val json = runCatching { if (raw.isBlank()) JSONObject() else JSONObject(raw) }.getOrElse { JSONObject() }

    if (status !in 200..299) {
      if (
        status == 403 && !isChallengeRetry && route != "/widget/challenge" &&
        json.optString("code") == "CHALLENGE_REQUIRED" && json.optString("provider") == "pow"
      ) {
        val ch = request("POST", "/widget/challenge", isChallengeRetry = true)
        val chToken = ch.optString("token")
        val difficulty = ch.optInt("difficulty", 0)
        val nonce = if (chToken.isNotBlank() && difficulty > 0) PowSolver.solve(chToken, difficulty) else null
        if (nonce != null) {
          return@withContext request(
            method, route, body, bearer,
            extraHeaders + mapOf(
              "x-quills-challenge-provider" to "pow",
              "x-quills-challenge-token" to chToken,
              "x-quills-challenge-nonce" to nonce,
            ),
            isChallengeRetry = true,
          )
        }
      }
      throw QuillsHttpException(
        status = status,
        message = json.optString("message").ifBlank { "HTTP $status" },
        code = json.optString("code").ifBlank { null },
      )
    }
    json
  }

  private fun encode(id: String): String = URLEncoder.encode(id, "UTF-8")
}
