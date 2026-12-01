pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "NoteKoi"

include(":app")
include(":core:model")
include(":core:network")
include(":core:auth")
include(":core:database")
include(":core:ui")
include(":feature:auth")
include(":feature:home")
include(":feature:library")
include(":feature:resource")
include(":feature:upload")
include(":feature:myspace")
include(":feature:inbox")
include(":feature:review")
include(":feature:admin")
