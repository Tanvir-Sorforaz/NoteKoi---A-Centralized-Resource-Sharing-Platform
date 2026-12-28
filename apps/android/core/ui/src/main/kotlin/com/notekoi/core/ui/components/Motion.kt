package com.notekoi.core.ui.components

import android.database.ContentObserver
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalInspectionMode

/**
 * Single app-wide reduced-motion signal provided by [NoteKoiTheme].
 * Avoids registering redundant ContentObservers on every animated row in LazyColumns.
 */
val LocalReducedMotion = compositionLocalOf<Boolean?> { null }

/**
 * Observes system ANIMATOR_DURATION_SCALE once and provides it via [LocalReducedMotion].
 */
@Composable
fun ProvideNoteKoiReducedMotion(content: @Composable () -> Unit) {
    val reduced = observeSystemReducedMotion()
    CompositionLocalProvider(LocalReducedMotion provides reduced, content = content)
}

/**
 * Centralized NoteKoi Android motion tokens and Compose transition specs.
 * Inspired by fluid, critically damped motion principles while preserving
 * NoteKoi's monochrome identity and 60fps performance on mid-range GPUs (e.g. Redmi Note 8).
 */
object NoteKoiMotion {
    object Durations {
        const val instant = 100
        const val fast = 150
        const val standard = 220
        const val screen = 260
        const val progress = 400
        const val segmentedPill = 450
        const val shimmer = 1200
    }

    object Easings {
        val standard = FastOutSlowInEasing
        val emphasized = CubicBezierEasing(0.2f, 0f, 0f, 1f)
        val pillOvershoot = CubicBezierEasing(0.34f, 1.35f, 0.64f, 1f)
    }

    /** Tactile press feedback spring (slightly lively bounce on buttons, cards, FAB). */
    fun pressSpring() = spring<Float>(
        dampingRatio = Spring.DampingRatioMediumBouncy,
        stiffness = Spring.StiffnessMedium,
    )

    /** Critically damped default UI settle spring (no overshoot — Apple WWDC damping 1.0). */
    fun settleSpring() = spring<Float>(
        dampingRatio = Spring.DampingRatioNoBouncy,
        stiffness = Spring.StiffnessMediumLow,
    )

    /** Crisp critically damped spring for small micro-interactions (chevrons, toggles, icons). */
    fun snappySpring() = spring<Float>(
        dampingRatio = Spring.DampingRatioNoBouncy,
        stiffness = Spring.StiffnessMedium,
    )

    /** Top-level tab and sibling destination crossfade with subtle depth scale. */
    fun fadeThrough(reducedMotion: Boolean): ContentTransform {
        if (reducedMotion) {
            return fadeIn(snap()) togetherWith fadeOut(snap())
        }
        return (fadeIn(tween(durationMillis = Durations.standard, easing = Easings.emphasized)) +
            scaleIn(
                initialScale = 0.985f,
                animationSpec = tween(durationMillis = Durations.standard, easing = Easings.emphasized),
            )) togetherWith fadeOut(tween(durationMillis = Durations.fast, easing = Easings.standard))
    }

    /**
     * Direction-aware spatial push/pop transition for drill-in screens
     * (Course detail, Folder detail, Resource detail, Auth steps, Console sub-pages).
     */
    fun pushTransition(forward: Boolean, reducedMotion: Boolean): ContentTransform {
        if (reducedMotion) {
            return fadeIn(snap()) togetherWith fadeOut(snap())
        }
        val enterOffset: (Int) -> Int = { width -> if (forward) (width * 0.06f).toInt() else -(width * 0.06f).toInt() }
        val exitOffset: (Int) -> Int = { width -> if (forward) -(width * 0.03f).toInt() else (width * 0.03f).toInt() }
        return (fadeIn(tween(durationMillis = Durations.standard, easing = Easings.emphasized)) +
            slideInHorizontally(
                animationSpec = tween(durationMillis = Durations.screen, easing = Easings.emphasized),
                initialOffsetX = enterOffset,
            )) togetherWith
            (fadeOut(tween(durationMillis = Durations.fast, easing = Easings.standard)) +
                slideOutHorizontally(
                    animationSpec = tween(durationMillis = Durations.standard, easing = Easings.standard),
                    targetOffsetX = exitOffset,
                ))
    }

    /** Gentle opacity-only crossfade for loading/empty/error/ready section swaps. */
    fun contentFade(reducedMotion: Boolean): ContentTransform {
        if (reducedMotion) {
            return fadeIn(snap()) togetherWith fadeOut(snap())
        }
        return fadeIn(tween(durationMillis = Durations.fast, easing = Easings.standard)) togetherWith
            fadeOut(tween(durationMillis = Durations.instant, easing = Easings.standard))
    }

    /** Quick swap for numeric KPIs and dynamic header labels. */
    fun valueSwap(reducedMotion: Boolean): ContentTransform {
        if (reducedMotion) {
            return fadeIn(snap()) togetherWith fadeOut(snap())
        }
        return fadeIn(tween(durationMillis = Durations.fast, easing = Easings.standard)) togetherWith
            fadeOut(tween(durationMillis = 120, easing = Easings.standard))
    }

    fun fabEnter(reducedMotion: Boolean): EnterTransition {
        if (reducedMotion) return fadeIn(snap())
        return fadeIn(tween(durationMillis = Durations.fast, easing = Easings.emphasized)) +
            scaleIn(
                initialScale = 0.88f,
                animationSpec = tween(durationMillis = Durations.standard, easing = Easings.emphasized),
            )
    }

    fun fabExit(reducedMotion: Boolean): ExitTransition {
        if (reducedMotion) return fadeOut(snap())
        return fadeOut(tween(durationMillis = 120, easing = Easings.standard)) +
            scaleOut(
                targetScale = 0.88f,
                animationSpec = tween(durationMillis = Durations.fast, easing = Easings.standard),
            )
    }

    /** Bottom floating action bar (e.g. bulk selection bar) sliding from bottom edge. */
    fun barEnter(reducedMotion: Boolean): EnterTransition {
        if (reducedMotion) return fadeIn(snap())
        return fadeIn(tween(durationMillis = Durations.fast, easing = Easings.emphasized)) +
            slideInVertically(
                animationSpec = tween(durationMillis = Durations.standard, easing = Easings.emphasized),
                initialOffsetY = { it / 2 },
            )
    }

    fun barExit(reducedMotion: Boolean): ExitTransition {
        if (reducedMotion) return fadeOut(snap())
        return fadeOut(tween(durationMillis = 120, easing = Easings.standard)) +
            slideOutVertically(
                animationSpec = tween(durationMillis = Durations.fast, easing = Easings.standard),
                targetOffsetY = { it / 2 },
            )
    }

    fun expandEnter(reducedMotion: Boolean): EnterTransition {
        if (reducedMotion) return fadeIn(snap())
        return fadeIn(tween(durationMillis = Durations.standard, easing = Easings.standard)) +
            expandVertically(
                expandFrom = Alignment.Top,
                animationSpec = tween(durationMillis = Durations.standard, easing = Easings.emphasized),
            )
    }

    fun collapseExit(reducedMotion: Boolean): ExitTransition {
        if (reducedMotion) return fadeOut(snap())
        return fadeOut(tween(durationMillis = Durations.fast, easing = Easings.standard)) +
            shrinkVertically(
                shrinkTowards = Alignment.Top,
                animationSpec = tween(durationMillis = Durations.standard, easing = Easings.emphasized),
            )
    }
}

@Composable
private fun observeSystemReducedMotion(): Boolean {
    if (LocalInspectionMode.current) return true
    val context = LocalContext.current
    val readScale = remember(context) {
        {
            runCatching {
                Settings.Global.getFloat(
                    context.contentResolver,
                    Settings.Global.ANIMATOR_DURATION_SCALE,
                    1f,
                )
            }.getOrDefault(1f) == 0f
        }
    }
    var reduced by remember(context) { mutableStateOf(readScale()) }
    DisposableEffect(context) {
        val uri = Settings.Global.getUriFor(Settings.Global.ANIMATOR_DURATION_SCALE)
        val observer = object : ContentObserver(Handler(Looper.getMainLooper())) {
            override fun onChange(selfChange: Boolean) {
                reduced = readScale()
            }
        }
        runCatching {
            context.contentResolver.registerContentObserver(uri, false, observer)
        }
        onDispose {
            runCatching { context.contentResolver.unregisterContentObserver(observer) }
        }
    }
    return reduced
}

/**
 * Reads the system animator duration scale from [LocalReducedMotion] (single observer in
 * NoteKoiTheme), falling back to a local observer only when rendered standalone.
 */
@Composable
fun rememberIsReducedMotionEnabled(): Boolean {
    val provided = LocalReducedMotion.current
    return provided ?: observeSystemReducedMotion()
}

/**
 * Shrinks interactive buttons and cards to [pressedScale] (default 92%) while pressed
 * and springs back on release. Respects system reduced motion.
 */
fun Modifier.pressScale(
    interactionSource: MutableInteractionSource,
    enabled: Boolean = true,
    pressedScale: Float = 0.92f,
): Modifier = composed {
    val reducedMotion = rememberIsReducedMotionEnabled()
    val isPressed by interactionSource.collectIsPressedAsState()
    val target = if (enabled && !reducedMotion && isPressed) pressedScale else 1f
    val scale by animateFloatAsState(
        targetValue = target,
        animationSpec = if (reducedMotion) snap() else NoteKoiMotion.pressSpring(),
        label = "press_scale",
    )
    graphicsLayer {
        scaleX = scale
        scaleY = scale
    }
}

/**
 * Smoothly rotates an expand/collapse chevron on the GPU without swapping icon bitmaps.
 */
fun Modifier.rotateByState(
    expanded: Boolean,
    targetDegrees: Float = 180f,
): Modifier = composed {
    val reducedMotion = rememberIsReducedMotionEnabled()
    val angle by animateFloatAsState(
        targetValue = if (expanded) targetDegrees else 0f,
        animationSpec = if (reducedMotion) snap() else NoteKoiMotion.snappySpring(),
        label = "chevron_rotation",
    )
    graphicsLayer { rotationZ = angle }
}

/**
 * Subtle compositor-only alpha pulse for loading placeholders.
 * Disables continuous animation when reduced motion is enabled.
 */
fun Modifier.noteKoiShimmer(enabled: Boolean = true): Modifier = composed {
    val reducedMotion = rememberIsReducedMotionEnabled()
    if (!enabled || reducedMotion) return@composed this
    val transition = rememberInfiniteTransition(label = "notekoi_shimmer")
    val alpha by transition.animateFloat(
        initialValue = 1f,
        targetValue = 0.62f,
        animationSpec = infiniteRepeatable(
            animation = tween(
                durationMillis = NoteKoiMotion.Durations.shimmer,
                easing = NoteKoiMotion.Easings.standard,
            ),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "notekoi_shimmer_alpha",
    )
    graphicsLayer { this.alpha = alpha }
}
