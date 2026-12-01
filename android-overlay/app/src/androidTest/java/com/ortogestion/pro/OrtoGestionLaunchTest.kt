package com.ortogestion.pro

import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

@RunWith(AndroidJUnit4::class)
class OrtoGestionLaunchTest {
    @Test
    fun appOpensAndLoadsCanonicalClinicalWebApp() {
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            val result = AtomicReference<String>()
            val latch = CountDownLatch(1)
            scenario.onActivity { activity ->
                val field = MainActivity::class.java.getDeclaredField("webView")
                field.isAccessible = true
                val webView = field.get(activity) as WebView
                webView.postDelayed({
                    webView.evaluateJavascript(
                        "JSON.stringify({title:document.title,ready:document.readyState,calc:typeof calcOrto,exporter:typeof exportAll})"
                    ) {
                        result.set(it)
                        latch.countDown()
                    }
                }, 1500)
            }
            assertTrue("WebView did not answer JavaScript probe", latch.await(20, TimeUnit.SECONDS))
            val json = result.get() ?: ""
            assertTrue("Canonical v2.3 HTML did not load: $json", json.contains("OrtoGestión Pro v2.3"))
            assertTrue("Application document is not ready: $json", json.contains("\"ready\":\"complete\"") || json.contains("\"ready\":\"interactive\""))
            assertTrue("Core clinical calculator is unavailable: $json", json.contains("\"calc\":\"function\""))
            assertTrue("Backup export function is unavailable: $json", json.contains("\"exporter\":\"function\""))
        } finally {
            scenario.close()
        }
    }
}