package com.notekoi.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TabBackStackTest {

    @Test
    fun `pushTabHistory records distinct previous tabs without consecutive duplicates`() {
        val history = mutableListOf<RootTab>()
        pushTabHistory(RootTab.HOME, RootTab.LIBRARY, history)
        pushTabHistory(RootTab.LIBRARY, RootTab.LIBRARY, history)
        pushTabHistory(RootTab.LIBRARY, RootTab.MY_SPACE, history)

        assertEquals(listOf(RootTab.HOME, RootTab.LIBRARY), history)
    }

    @Test
    fun `popTabHistory pops in LIFO order and falls back to startTab before exiting`() {
        val history = mutableListOf(RootTab.HOME, RootTab.LIBRARY)

        val firstPop = popTabHistory(RootTab.MY_SPACE, RootTab.HOME, history)
        assertEquals(RootTab.LIBRARY, firstPop)

        val secondPop = popTabHistory(RootTab.LIBRARY, RootTab.HOME, history)
        assertEquals(RootTab.HOME, secondPop)

        val atRoot = popTabHistory(RootTab.HOME, RootTab.HOME, history)
        assertNull(atRoot)
    }

    @Test
    fun `popTabHistory returns startTab when history is empty on non-start tab`() {
        val history = mutableListOf<RootTab>()
        val popped = popTabHistory(RootTab.PROFILE, RootTab.HOME, history)
        assertEquals(RootTab.HOME, popped)
    }
}
