package app.kaneo.quills

import java.net.URI
import java.net.URLEncoder
import java.security.MessageDigest

enum class QuillsMode(val wireValue: String) {
  FULL("full"),
  SUPPORT("support"),
}

data class QuillsConfiguration(
  val instanceUrl: String,
  val workspace: String,
  val baseUrl: String? = null,
  val locale: String? = null,
  val mode: QuillsMode = QuillsMode.SUPPORT,
  val defaultMetadata: Map<String, String> = emptyMap(),
) {
  init {
    val parsed = URI(instanceUrl)
    require(parsed.scheme == "https" || parsed.scheme == "http") {
      "instanceUrl must be an http(s) URL"
    }
    if (baseUrl != null) {
      val parsedBase = URI(baseUrl)
      require(parsedBase.scheme == "https" || parsedBase.scheme == "http") {
        "baseUrl must be an http(s) URL"
      }
    }
    require(Regex("^[A-Za-z0-9_-]{1,200}$").matches(workspace)) {
      "workspace must be a valid workspace ID or slug"
    }
  }

  val normalizedInstanceUrl: String = instanceUrl.trimEnd('/')
  val apiBase: String =
    "$normalizedInstanceUrl/api/quills-public/${URLEncoder.encode(workspace, "UTF-8")}"
  val sdkScriptUrl: String =
    baseUrl?.trimEnd('/')?.let { "$it/sdk.js" } ?: "$apiBase/widget/sdk.js"
  val webViewBaseUrl: String = baseUrl?.trimEnd('/') ?: normalizedInstanceUrl

  /** Exact origin + path-boundary check preventing prefix bypasses (e.g. `host.attacker.tld`). */
  fun isTrustedWebViewUrl(candidate: String?): Boolean {
    if (candidate.isNullOrBlank()) return false
    val base = runCatching { URI(webViewBaseUrl) }.getOrNull() ?: return false
    val target = runCatching { URI(candidate) }.getOrNull() ?: return false
    val baseScheme = base.scheme?.lowercase() ?: return false
    val targetScheme = target.scheme?.lowercase() ?: return false
    if (baseScheme != targetScheme) return false
    val baseHost = base.host?.lowercase() ?: return false
    val targetHost = target.host?.lowercase() ?: return false
    if (baseHost != targetHost) return false
    if (effectivePort(base) != effectivePort(target)) return false
    val basePath = (base.rawPath ?: "").trimEnd('/')
    if (basePath.isEmpty()) return true
    val targetPath = target.rawPath ?: ""
    return targetPath == basePath || targetPath.startsWith("$basePath/")
  }

  private fun effectivePort(uri: URI): Int = when {
    uri.port > 0 -> uri.port
    uri.scheme?.equals("https", ignoreCase = true) == true -> 443
    else -> 80
  }
}

internal object PowSolver {
  fun solve(token: String, difficulty: Int, maxAttempts: Int = 2_000_000): String? {
    if (difficulty !in 1..24) return null
    val md = MessageDigest.getInstance("SHA-256")
    for (nonce in 0 until maxAttempts) {
      md.reset()
      val digest = md.digest("$token:$nonce".toByteArray(Charsets.UTF_8))
      if (hasLeadingZeroBits(digest, difficulty)) return nonce.toString()
    }
    return null
  }

  private fun hasLeadingZeroBits(bytes: ByteArray, bits: Int): Boolean {
    var remaining = bits
    for (raw in bytes) {
      if (remaining <= 0) return true
      val b = raw.toInt() and 0xFF
      if (remaining >= 8) {
        if (b != 0) return false
        remaining -= 8
      } else {
        val mask = (0xFF shl (8 - remaining)) and 0xFF
        return (b and mask) == 0
      }
    }
    return true
  }
}
