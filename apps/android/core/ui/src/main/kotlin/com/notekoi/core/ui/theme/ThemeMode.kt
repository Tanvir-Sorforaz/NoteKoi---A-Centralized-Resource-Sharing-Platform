package com.notekoi.core.ui.theme

import android.content.Context
import androidx.compose.runtime.Immutable

/**
 * User-selectable appearance mode across NoteKoi Android.
 * Stored in plain app preferences (non-sensitive UI setting).
 */
@Immutable
enum class ThemeMode(val storageKey: String, val label: String) {
    SYSTEM("system", "System"),
    LIGHT("light", "Light"),
    DARK("dark", "Dark"),
    ;

    companion object {
        private const val PREFS_NAME = "notekoi_appearance"
        private const val KEY_THEME_MODE = "theme_mode"

        fun fromStorageKey(key: String?): ThemeMode =
            entries.firstOrNull { it.storageKey == key } ?: SYSTEM

        fun load(context: Context): ThemeMode {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            return fromStorageKey(prefs.getString(KEY_THEME_MODE, SYSTEM.storageKey))
        }

        fun save(context: Context, mode: ThemeMode) {
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_THEME_MODE, mode.storageKey)
                .apply()
        }
    }
}
