plugins {
    id("com.android.application")
}

// The game itself: `npm run build:pico` writes it to dist-pico, and it goes into the app's assets.
val game = rootProject.file("../dist-pico")

android {
    namespace = "app.vercel.shadowfolk.pico"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.vercel.shadowfolk.pico"
        minSdk = 29
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint {
        abortOnError = true
    }
}

val packGame = tasks.register<Sync>("packGame") {
    doFirst { check(game.resolve("index.html").isFile) { "No game in $game. Run `npm run build:pico` first." } }
    from(game) { exclude(".well-known") } // only for the website: it links the site to the Quest app
    into(layout.buildDirectory.dir("game/web"))
}
android.sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("game"))
tasks.named("preBuild") { dependsOn(packGame) }

dependencies {
    testImplementation("junit:junit:4.13.2")
}
