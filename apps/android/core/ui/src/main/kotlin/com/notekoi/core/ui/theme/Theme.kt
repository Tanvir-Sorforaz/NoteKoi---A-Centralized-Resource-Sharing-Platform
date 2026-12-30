package com.notekoi.core.ui.theme

import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

// =============================================================================
// Brand & Core Palette Tokens (Matched to Web apps/web/src/app/globals.css)
// =============================================================================

object NoteKoiPalette {
    // Web Light Mode (:root)
    val LightBackground = Color(0xFFF7F6F2)        // hsl(48 24% 96%)
    val LightForeground = Color(0xFF1B1B1D)        // hsl(240 5% 11%)
    val LightCard = Color(0xFFFFFFFF)              // hsl(0 0% 100%)
    val LightSurfaceSecondary = Color(0xFFFBFBF9)  // hsl(48 20% 98%)
    val LightMuted = Color(0xFFF7F6F3)             // hsl(48 17% 96%)
    val LightMutedForeground = Color(0xFF686873)   // hsl(240 5% 43%)
    val LightPrimary = Color(0xFF3F4DCA)           // hsl(234 57% 52%)
    val LightPrimaryForeground = Color(0xFFFFFFFF) // hsl(0 0% 100%)
    val LightPrimarySoft = Color(0xFFF0F1FF)       // hsl(233 100% 97%)
    val LightBorder = Color(0xFFE6E5E0)            // hsl(45 12% 89%)
    val LightInput = Color(0xFFD6D3CD)             // hsl(45 10% 82%)
    val LightPurpleSoft = Color(0xFFF1EAFA)        // hsl(267 64% 95%)
    val LightPurple = Color(0xFF522886)            // hsl(267 54% 34%)
    val LightSuccessSoft = Color(0xFFE6F4EC)       // hsl(145 38% 93%)
    val LightSuccess = Color(0xFF1F7A50)           // hsl(152 59% 30%)
    val LightWarningSoft = Color(0xFFFFF3D6)       // hsl(42 100% 92%)
    val LightWarning = Color(0xFF8A5A00)           // hsl(39 100% 27%)
    val LightDangerSoft = Color(0xFFFBE9E9)        // hsl(0 70% 95%)
    val LightDanger = Color(0xFFA22020)            // hsl(0 67% 38%)

    // Web Dark Mode (.dark)
    val DarkBackground = Color(0xFF15181E)         // hsl(220 16% 10%)
    val DarkForeground = Color(0xFFEDEFF3)         // hsl(220 20% 94%)
    val DarkCard = Color(0xFF1C1F26)               // hsl(220 15% 13%)
    val DarkSurfaceSecondary = Color(0xFF21242C)   // hsl(220 14% 15%)
    val DarkMuted = Color(0xFF23272F)              // hsl(220 14% 16%)
    val DarkMutedForeground = Color(0xFFABB0BA)    // hsl(220 10% 70%)
    val DarkPrimary = Color(0xFF7883E2)            // hsl(234 65% 68%)
    val DarkPrimaryForeground = Color(0xFF131720)  // hsl(220 25% 10%)
    val DarkPrimarySoft = Color(0xFF252946)        // hsl(234 30% 21%)
    val DarkBorder = Color(0xFF31363F)             // hsl(220 12% 22%)
    val DarkInput = Color(0xFF3F4550)              // hsl(220 12% 28%)
    val DarkPurpleSoft = Color(0xFF372B46)         // hsl(267 24% 22%)
    val DarkPurple = Color(0xFFC3A0EE)             // hsl(267 70% 78%)
    val DarkSuccessSoft = Color(0xFF214533)        // hsl(150 35% 20%)
    val DarkSuccess = Color(0xFF70CD96)            // hsl(145 48% 62%)
    val DarkWarningSoft = Color(0xFF4E3D1D)        // hsl(39 45% 21%)
    val DarkWarning = Color(0xFFF3C968)            // hsl(42 85% 68%)
    val DarkDangerSoft = Color(0xFF532222)         // hsl(0 42% 23%)
    val DarkDanger = Color(0xFFE07B7B)             // hsl(0 62% 68%)

    // Deep slate-indigo hero header anchors (cohesive with web palette)
    val HeaderSurfaceLight = Color(0xFF1B2038)
    val HeaderSurfaceDark = Color(0xFF12151C)
    val HeaderEndLight = Color(0xFF242B4F)
    val HeaderEndDark = Color(0xFF1A1E2B)

    // Back-compat aliases used across previews / viewer
    val Black = Color(0xFF15181E)
    val White = Color(0xFFFFFFFF)
    val Silver = Color(0xFFABB0BA)
    val Slate = Color(0xFF686873)
    val LightToggleTrack = LightMuted
    val DarkToggleTrack = DarkMuted
}

// Light Mode: Warm Paper, Pure White Cards & Web Indigo
val NoteKoiLightColors = lightColorScheme(
    primary = NoteKoiPalette.LightPrimary,                      // #3F4DCA
    onPrimary = NoteKoiPalette.LightPrimaryForeground,          // #FFFFFF (6.73:1)
    primaryContainer = NoteKoiPalette.LightPrimarySoft,         // #F0F1FF
    onPrimaryContainer = NoteKoiPalette.LightPrimary,           // #3F4DCA (6.01:1)
    secondary = NoteKoiPalette.LightMutedForeground,            // #686873
    onSecondary = NoteKoiPalette.LightCard,                     // #FFFFFF (5.49:1)
    secondaryContainer = NoteKoiPalette.LightMuted,             // #F7F6F3
    onSecondaryContainer = NoteKoiPalette.LightForeground,      // #1B1B1D (15.99:1)
    tertiary = NoteKoiPalette.LightPurple,                      // #522886
    onTertiary = NoteKoiPalette.LightCard,                      // #FFFFFF
    tertiaryContainer = NoteKoiPalette.LightPurpleSoft,         // #F1EAFA
    onTertiaryContainer = NoteKoiPalette.LightPurple,           // #522886 (8.95:1)
    background = NoteKoiPalette.LightBackground,                // #F7F6F2
    onBackground = NoteKoiPalette.LightForeground,              // #1B1B1D (15.99:1)
    surface = NoteKoiPalette.LightBackground,                   // #F7F6F2
    onSurface = NoteKoiPalette.LightForeground,                 // #1B1B1D (15.99:1)
    surfaceVariant = NoteKoiPalette.LightMuted,                 // #F7F6F3
    onSurfaceVariant = NoteKoiPalette.LightMutedForeground,     // #686873 (5.09:1 on bg)
    surfaceContainerLowest = NoteKoiPalette.LightCard,          // #FFFFFF (elevated cards)
    surfaceContainerLow = NoteKoiPalette.LightSurfaceSecondary, // #FBFBF9
    surfaceContainer = NoteKoiPalette.LightMuted,               // #F7F6F3
    surfaceContainerHigh = Color(0xFFEFEEE9),                   // subtle grouped track
    surfaceContainerHighest = NoteKoiPalette.LightBorder,       // #E6E5E0
    outline = NoteKoiPalette.LightInput,                        // #D6D3CD
    outlineVariant = NoteKoiPalette.LightBorder,                // #E6E5E0
    error = NoteKoiPalette.LightDanger,                         // #A22020
    onError = NoteKoiPalette.LightCard,                         // #FFFFFF
    errorContainer = NoteKoiPalette.LightDangerSoft,            // #FBE9E9
    onErrorContainer = NoteKoiPalette.LightDanger,              // #A22020 (6.52:1)
)

// Dark Mode: Deep Slate Navy, Elevated Slate Cards & Periwinkle Indigo
val NoteKoiDarkColors = darkColorScheme(
    primary = NoteKoiPalette.DarkPrimary,                       // #7883E2
    onPrimary = NoteKoiPalette.DarkPrimaryForeground,           // #131720 (5.24:1)
    primaryContainer = NoteKoiPalette.DarkPrimarySoft,          // #252946
    onPrimaryContainer = NoteKoiPalette.DarkForeground,         // #EDEFF3 (11.7+:1)
    secondary = NoteKoiPalette.DarkMutedForeground,             // #ABB0BA
    onSecondary = NoteKoiPalette.DarkPrimaryForeground,         // #131720
    secondaryContainer = NoteKoiPalette.DarkMuted,              // #23272F
    onSecondaryContainer = NoteKoiPalette.DarkForeground,       // #EDEFF3
    tertiary = NoteKoiPalette.DarkPurple,                       // #C3A0EE
    onTertiary = NoteKoiPalette.DarkPrimaryForeground,          // #131720
    tertiaryContainer = NoteKoiPalette.DarkPurpleSoft,          // #372B46
    onTertiaryContainer = NoteKoiPalette.DarkPurple,            // #C3A0EE (6.02:1)
    background = NoteKoiPalette.DarkBackground,                 // #15181E
    onBackground = NoteKoiPalette.DarkForeground,               // #EDEFF3 (15.38:1)
    surface = NoteKoiPalette.DarkBackground,                    // #15181E
    onSurface = NoteKoiPalette.DarkForeground,                  // #EDEFF3 (15.38:1)
    surfaceVariant = NoteKoiPalette.DarkCard,                   // #1C1F26
    onSurfaceVariant = NoteKoiPalette.DarkMutedForeground,      // #ABB0BA (7.54:1 on card)
    surfaceContainerLowest = NoteKoiPalette.HeaderSurfaceDark,  // #12151C
    surfaceContainerLow = Color(0xFF181B22),
    surfaceContainer = NoteKoiPalette.DarkCard,                 // #1C1F26 (elevated cards)
    surfaceContainerHigh = NoteKoiPalette.DarkMuted,            // #23272F (tracks)
    surfaceContainerHighest = Color(0xFF2B303A),
    outline = NoteKoiPalette.DarkInput,                         // #3F4550
    outlineVariant = NoteKoiPalette.DarkBorder,                 // #31363F
    error = NoteKoiPalette.DarkDanger,                          // #E07B7B
    onError = NoteKoiPalette.DarkPrimaryForeground,             // #131720
    errorContainer = NoteKoiPalette.DarkDangerSoft,             // #532222
    onErrorContainer = Color(0xFFF2B8B5),                       // crisp contrast on #532222
)

// =============================================================================
// Extended Semantic & Component Tokens
// =============================================================================

@Immutable
data class NoteKoiExtendedColors(
    val isDark: Boolean,
    val adminHeader: Color,
    val onAdminHeader: Color,
    val onAdminHeaderMuted: Color,
    val headerBorder: Color,
    val toggleTrack: Color,
    val activeTab: Color,
    val onActiveTab: Color,
    val progress: Color,
    val progressTrack: Color,
    val progressText: Color,
    val onProgress: Color,
    val gold: Color,
    val onGold: Color,
    val orchid: Color,
    val onOrchid: Color,
    val warningContainer: Color,
    val onWarningContainer: Color,
    val successContainer: Color,
    val onSuccessContainer: Color,
    val glassFill: Color,
    val glassBorder: Color,
    val headerGradientStart: Color,
    val headerGradientEnd: Color,
)

val NoteKoiLightExtendedColors = NoteKoiExtendedColors(
    isDark = false,
    adminHeader = NoteKoiPalette.HeaderSurfaceLight,            // #1B2038
    onAdminHeader = Color(0xFFFFFFFF),
    onAdminHeaderMuted = Color(0xFFC2C9DC),
    headerBorder = NoteKoiPalette.DarkBorder,                   // #31363F
    toggleTrack = Color(0xFFEFEEE9),                            // soft warm track
    activeTab = NoteKoiPalette.LightPrimarySoft,                // #F0F1FF (matches web active nav)
    onActiveTab = NoteKoiPalette.LightPrimary,                  // #3F4DCA (6.01:1)
    progress = NoteKoiPalette.LightPrimary,                     // #3F4DCA
    progressTrack = NoteKoiPalette.LightBorder,                 // #E6E5E0
    progressText = NoteKoiPalette.LightPrimary,                 // #3F4DCA
    onProgress = NoteKoiPalette.LightPrimaryForeground,
    gold = NoteKoiPalette.DarkWarning,                          // #F3C968 badge pop on dark header
    onGold = NoteKoiPalette.DarkPrimaryForeground,              // #131720
    orchid = NoteKoiPalette.LightPurple,                        // #522886
    onOrchid = NoteKoiPalette.LightCard,                        // #FFFFFF
    warningContainer = NoteKoiPalette.LightWarningSoft,         // #FFF3D6
    onWarningContainer = NoteKoiPalette.LightWarning,           // #8A5A00 (5.40:1)
    successContainer = NoteKoiPalette.LightSuccessSoft,         // #E6F4EC
    onSuccessContainer = NoteKoiPalette.LightSuccess,           // #1F7A50 (4.70:1)
    glassFill = Color(0xCCFBFBF9),                              // 80% frosted warm white
    glassBorder = NoteKoiPalette.LightBorder,                   // #E6E5E0
    headerGradientStart = NoteKoiPalette.HeaderSurfaceLight,    // #1B2038
    headerGradientEnd = NoteKoiPalette.HeaderEndLight,          // #242B4F
)

val NoteKoiDarkExtendedColors = NoteKoiExtendedColors(
    isDark = true,
    adminHeader = NoteKoiPalette.HeaderSurfaceDark,             // #12151C
    onAdminHeader = NoteKoiPalette.DarkForeground,              // #EDEFF3
    onAdminHeaderMuted = NoteKoiPalette.DarkMutedForeground,    // #ABB0BA
    headerBorder = NoteKoiPalette.DarkBorder,                   // #31363F
    toggleTrack = NoteKoiPalette.DarkMuted,                     // #23272F
    activeTab = NoteKoiPalette.DarkPrimarySoft,                 // #252946 (matches web dark active nav)
    onActiveTab = NoteKoiPalette.DarkForeground,                // #EDEFF3
    progress = NoteKoiPalette.DarkPrimary,                      // #7883E2
    progressTrack = NoteKoiPalette.DarkBorder,                  // #31363F
    progressText = NoteKoiPalette.DarkPrimary,                  // #7883E2
    onProgress = NoteKoiPalette.DarkPrimaryForeground,
    gold = NoteKoiPalette.DarkWarning,                          // #F3C968
    onGold = NoteKoiPalette.DarkPrimaryForeground,              // #131720
    orchid = NoteKoiPalette.DarkPurple,                         // #C3A0EE
    onOrchid = NoteKoiPalette.DarkPrimaryForeground,            // #131720
    warningContainer = NoteKoiPalette.DarkWarningSoft,          // #4E3D1D
    onWarningContainer = NoteKoiPalette.DarkWarning,            // #F3C968 (6.68:1)
    successContainer = NoteKoiPalette.DarkSuccessSoft,          // #214533
    onSuccessContainer = NoteKoiPalette.DarkSuccess,            // #70CD96 (5.52:1)
    glassFill = Color(0xCC1C1F26),                              // 80% frosted dark slate
    glassBorder = NoteKoiPalette.DarkBorder,                    // #31363F
    headerGradientStart = NoteKoiPalette.HeaderSurfaceDark,     // #12151C
    headerGradientEnd = NoteKoiPalette.HeaderEndDark,           // #1A1E2B
)

val LocalNoteKoiColors = staticCompositionLocalOf { NoteKoiLightExtendedColors }

// =============================================================================
// Spacing, Radii & Touch Target Tokens (No hardcoded sizes in features)
// =============================================================================

@Immutable
data class NoteKoiSpacing(
    val xxs: Dp = 2.dp,
    val xs: Dp = 4.dp,
    val sm: Dp = 8.dp,
    val md: Dp = 12.dp,
    val lg: Dp = 16.dp,
    val xl: Dp = 20.dp,
    val xxl: Dp = 24.dp,
    val section: Dp = 20.dp,
    val screenBottomInset: Dp = 96.dp,
)

@Immutable
data class NoteKoiRadii(
    val xs: Dp = 6.dp,
    val sm: Dp = 10.dp,
    val md: Dp = 14.dp,
    val lg: Dp = 18.dp,
    val xl: Dp = 24.dp,
    val pill: Dp = 999.dp,
)

@Immutable
data class NoteKoiSizes(
    val minTouchTarget: Dp = 48.dp,
    val iconSm: Dp = 18.dp,
    val iconMd: Dp = 22.dp,
    val iconLg: Dp = 26.dp,
    val avatarMd: Dp = 40.dp,
    val bottomBarHeight: Dp = 68.dp,
    val searchBarHeight: Dp = 52.dp,
    val hairline: Dp = 1.dp,
    val glassBlurRadius: Dp = 18.dp,
    val progressBarHeight: Dp = 6.dp,
)

val LocalNoteKoiSpacing = staticCompositionLocalOf { NoteKoiSpacing() }
val LocalNoteKoiRadii = staticCompositionLocalOf { NoteKoiRadii() }
val LocalNoteKoiSizes = staticCompositionLocalOf { NoteKoiSizes() }

object NoteKoiTokens {
    val colors: NoteKoiExtendedColors
        @Composable get() = LocalNoteKoiColors.current
    val spacing: NoteKoiSpacing
        @Composable get() = LocalNoteKoiSpacing.current
    val radii: NoteKoiRadii
        @Composable get() = LocalNoteKoiRadii.current
    val sizes: NoteKoiSizes
        @Composable get() = LocalNoteKoiSizes.current
}

@Composable
fun noteKoiCardContainerColor(): Color =
    if (LocalNoteKoiColors.current.isDark) MaterialTheme.colorScheme.surfaceContainer
    else MaterialTheme.colorScheme.surfaceContainerLowest

val NoteKoiShapes = Shapes(
    extraSmall = RoundedCornerShape(6.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp),
)

@Composable
fun NoteKoiTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    // Hardcoded false so Android Material You never overrides monochrome tokens.
    @Suppress("UNUSED_PARAMETER") dynamicColor: Boolean = false,
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) NoteKoiDarkColors else NoteKoiLightColors
    val extendedColors = if (darkTheme) NoteKoiDarkExtendedColors else NoteKoiLightExtendedColors
    val view = LocalView.current

    if (!view.isInEditMode) {
        SideEffect {
            val window = (view.context as? Activity)?.window
            if (window != null) {
                @Suppress("DEPRECATION")
                window.statusBarColor = colorScheme.surface.toArgb()
                @Suppress("DEPRECATION")
                window.navigationBarColor = colorScheme.surfaceContainer.toArgb()
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = !darkTheme
                controller.isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(
        LocalNoteKoiColors provides extendedColors,
        LocalNoteKoiSpacing provides NoteKoiSpacing(),
        LocalNoteKoiRadii provides NoteKoiRadii(),
        LocalNoteKoiSizes provides NoteKoiSizes(),
    ) {
        com.notekoi.core.ui.components.ProvideNoteKoiReducedMotion {
            MaterialTheme(
                colorScheme = colorScheme,
                typography = NoteKoiTypography,
                shapes = NoteKoiShapes,
                content = content,
            )
        }
    }
}

// =============================================================================
// Dedicated Dark Document Viewer Tokens (Monochrome Black, White & Silver)
// =============================================================================

@Immutable
data class NoteKoiViewerColors(
    val background: Color,
    val surface: Color,
    val surfaceBorder: Color,
    val controlBorder: Color,
    val onSurface: Color,
    val onSurfaceMuted: Color,
    val accent: Color,
    val protectedBadgeBg: Color,
    val protectedBadgeFg: Color,
    val protectedBannerBg: Color,
    val protectedBannerFg: Color,
    val pagePaper: Color,
    val pageInk: Color,
)

val NoteKoiDarkViewerColors = NoteKoiViewerColors(
    background = NoteKoiPalette.Black,                 // #000000
    surface = NoteKoiPalette.DarkCard,                 // #121314
    surfaceBorder = NoteKoiPalette.DarkBorder,         // #2C2F31
    controlBorder = NoteKoiPalette.Slate,              // #5C6366
    onSurface = NoteKoiPalette.White,                  // 18.67:1 on #121314
    onSurfaceMuted = NoteKoiPalette.Silver,            // 7.93:1 on #121314
    accent = NoteKoiPalette.White,                     // 18.67:1 on #121314
    protectedBadgeBg = NoteKoiPalette.DarkBorder,      // #2C2F31
    protectedBadgeFg = NoteKoiPalette.White,           // 13.45:1 on #2C2F31
    protectedBannerBg = NoteKoiPalette.DarkToggleTrack,// #1D1F20
    protectedBannerFg = NoteKoiPalette.White,          // 16.65:1 on #1D1F20
    pagePaper = NoteKoiPalette.White,                  // #FFFFFF
    pageInk = NoteKoiPalette.Black,                    // 21.00:1 on #FFFFFF
)

val LocalNoteKoiViewerColors = staticCompositionLocalOf { NoteKoiDarkViewerColors }

object NoteKoiViewerTokens {
    val colors: NoteKoiViewerColors
        @Composable get() = LocalNoteKoiViewerColors.current
}

/**
 * Wraps the in-app document viewer with dedicated dark monochrome viewer tokens
 * regardless of whether the surrounding app is in light or dark system mode.
 */
@Composable
fun NoteKoiViewerTheme(
    content: @Composable () -> Unit,
) {
    CompositionLocalProvider(
        LocalNoteKoiViewerColors provides NoteKoiDarkViewerColors,
    ) {
        content()
    }
}
