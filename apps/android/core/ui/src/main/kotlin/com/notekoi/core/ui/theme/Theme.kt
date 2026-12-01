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
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat

// Light Mode: Emerald Campus & Warm Paper (extracted from HTML CSS variables)
val NoteKoiLightColors = lightColorScheme(
    primary = Color(0xFF146C43),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFB7F0CC),
    onPrimaryContainer = Color(0xFF002111),
    secondary = Color(0xFF7D5236),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFFFDBC7),
    onSecondaryContainer = Color(0xFF2F1402),
    tertiary = Color(0xFF674FA3),
    onTertiary = Color(0xFFFFFFFF),
    tertiaryContainer = Color(0xFFE9DDFF),
    onTertiaryContainer = Color(0xFF22095D),
    background = Color(0xFFFAF9F5),
    onBackground = Color(0xFF191C1A),
    surface = Color(0xFFFAF9F5),
    onSurface = Color(0xFF191C1A),
    surfaceVariant = Color(0xFFF3F1EA),
    onSurfaceVariant = Color(0xFF434942),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFF3F1EA),
    surfaceContainer = Color(0xFFF3F1EA),
    surfaceContainerHigh = Color(0xFFE9E6DC),
    surfaceContainerHighest = Color(0xFFDFDBD0),
    outline = Color(0xFF737971),
    outlineVariant = Color(0xFFC3C8BF),
    error = Color(0xFFBA1A1A),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFFDAD6),
    onErrorContainer = Color(0xFF410002),
)

// Dark Mode: Deep Pine Charcoal (extracted from HTML CSS variables)
val NoteKoiDarkColors = darkColorScheme(
    primary = Color(0xFF89D6A8),
    onPrimary = Color(0xFF00381F),
    primaryContainer = Color(0xFF0A5231),
    onPrimaryContainer = Color(0xFFB7F0CC),
    secondary = Color(0xFFF0B896),
    onSecondary = Color(0xFF48260E),
    secondaryContainer = Color(0xFF5F3B22),
    onSecondaryContainer = Color(0xFFFFDBC7),
    tertiary = Color(0xFFD0BCFF),
    onTertiary = Color(0xFF381E72),
    tertiaryContainer = Color(0xFF4F378B),
    onTertiaryContainer = Color(0xFFE9DDFF),
    background = Color(0xFF121512),
    onBackground = Color(0xFFE2E3DE),
    surface = Color(0xFF121512),
    onSurface = Color(0xFFE2E3DE),
    surfaceVariant = Color(0xFF1A1E1A),
    onSurfaceVariant = Color(0xFFC3C8BF),
    surfaceContainerLowest = Color(0xFF0D100D),
    surfaceContainerLow = Color(0xFF1A1E1A),
    surfaceContainer = Color(0xFF1A1E1A),
    surfaceContainerHigh = Color(0xFF242924),
    surfaceContainerHighest = Color(0xFF2F352F),
    outline = Color(0xFF8D928A),
    outlineVariant = Color(0xFF434942),
    error = Color(0xFFFFB4AB),
    onError = Color(0xFF690005),
    errorContainer = Color(0xFF93000A),
    onErrorContainer = Color(0xFFFFDAD6),
)

@Immutable
data class NoteKoiExtendedColors(
    val warningContainer: Color,
    val onWarningContainer: Color,
)

val NoteKoiLightExtendedColors = NoteKoiExtendedColors(
    warningContainer = Color(0xFFFDECC8),
    onWarningContainer = Color(0xFF382500),
)

val NoteKoiDarkExtendedColors = NoteKoiExtendedColors(
    warningContainer = Color(0xFF513A05),
    onWarningContainer = Color(0xFFFDECC8),
)

val LocalNoteKoiColors = staticCompositionLocalOf { NoteKoiLightExtendedColors }

@Composable
fun noteKoiCardContainerColor(): Color =
    if (isSystemInDarkTheme()) MaterialTheme.colorScheme.surfaceContainer
    else MaterialTheme.colorScheme.surfaceContainerLowest

val NoteKoiShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp),
)

@Composable
fun NoteKoiTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    // Hardcoded false so Android Material You never overrides Emerald Campus & Warm Paper.
    @Suppress("UNUSED_PARAMETER") dynamicColor: Boolean = false,
    content: @Composable () -> Unit,
) {
    // Dynamic color is strictly ignored and hardcoded to false to enforce brand parity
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
                // Dark icons on Warm Paper (Light), light icons on Pine Charcoal (Dark)
                controller.isAppearanceLightStatusBars = !darkTheme
                controller.isAppearanceLightNavigationBars = !darkTheme
            }
        }
    }

    CompositionLocalProvider(LocalNoteKoiColors provides extendedColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = NoteKoiTypography,
            shapes = NoteKoiShapes,
            content = content,
        )
    }
}
