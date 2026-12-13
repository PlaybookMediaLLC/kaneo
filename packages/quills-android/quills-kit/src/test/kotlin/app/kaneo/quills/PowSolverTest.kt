package app.kaneo.quills

import java.security.MessageDigest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PowSolverTest {
  private fun sha256(input: String): ByteArray =
    MessageDigest.getInstance("SHA-256").digest(input.toByteArray(Charsets.UTF_8))

  private fun leadingZeroBits(bytes: ByteArray): Int {
    var count = 0
    for (raw in bytes) {
      val b = raw.toInt() and 0xFF
      if (b == 0) {
        count += 8
      } else {
        for (bit in 7 downTo 0) {
          if ((b and (1 shl bit)) == 0) count += 1 else return count
        }
      }
    }
    return count
  }

  @Test
  fun rejectsOutOfRangeDifficulty() {
    assertNull(PowSolver.solve("token-a", 0))
    assertNull(PowSolver.solve("token-a", -1))
    assertNull(PowSolver.solve("token-a", 25))
  }

  @Test
  fun solvesAcrossByteBoundaryDifficulties() {
    for (difficulty in listOf(1, 4, 7, 8, 9, 12)) {
      val token = "kaneo-pow-vector-$difficulty"
      val nonce = PowSolver.solve(token, difficulty)
      assertNotNull(nonce, "Expected PoW solution for difficulty $difficulty")
      val digest = sha256("$token:$nonce")
      assertTrue(
        leadingZeroBits(digest) >= difficulty,
        "Digest for difficulty $difficulty had only ${leadingZeroBits(digest)} leading zero bits",
      )
    }
  }

  @Test
  fun rejectsUntrustedWebViewPrefixBypasses() {
    val cfg = QuillsConfiguration(
      instanceUrl = "https://support.example.com",
      workspace = "acme",
    )
    assertTrue(cfg.isTrustedWebViewUrl("https://support.example.com/portal"))
    assertFalse(cfg.isTrustedWebViewUrl("https://support.example.com.evil.tld/portal"))
    assertFalse(cfg.isTrustedWebViewUrl("javascript:alert(1)"))
    assertEquals("https://support.example.com/api/quills-public/acme", cfg.apiBase)
  }
}
