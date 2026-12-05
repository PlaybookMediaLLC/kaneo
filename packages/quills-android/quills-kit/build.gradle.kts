plugins {
  kotlin("jvm") version "2.1.0"
}

group = "app.kaneo.quills"
version = "0.1.0"

kotlin {
  jvmToolchain(17)
}

dependencies {
  implementation("org.jetbrains.kotlinx:kotlinx-coroutines-core:1.9.0")
  implementation("org.json:json:20240303")
  testImplementation(kotlin("test"))
}
