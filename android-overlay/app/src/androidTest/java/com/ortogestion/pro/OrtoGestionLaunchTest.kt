package com.ortogestion.pro

import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertTrue
import org.json.JSONObject
import org.json.JSONTokener
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

@RunWith(AndroidJUnit4::class)
class OrtoGestionLaunchTest {
    private fun probe(webView: WebView, javascript: String): String {
        val result = AtomicReference<String>()
        val latch = CountDownLatch(1)
        webView.post {
            webView.evaluateJavascript(javascript) {
                result.set(it ?: "")
                latch.countDown()
            }
        }
        assertTrue("WebView did not answer JavaScript probe", latch.await(25, TimeUnit.SECONDS))
        return result.get() ?: ""
    }

    private fun webViewOf(activity: MainActivity): WebView {
        val field = MainActivity::class.java.getDeclaredField("webView")
        field.isAccessible = true
        return field.get(activity) as WebView
    }

    @Test
    fun appOpensAndLoadsCanonicalClinicalWebApp() {
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            val result = AtomicReference<String>()
            val latch = CountDownLatch(1)
            scenario.onActivity { activity ->
                val webView = webViewOf(activity)
                webView.postDelayed({
                    webView.evaluateJavascript(
                        "JSON.stringify({title:document.title,ready:document.readyState,calc:typeof calcOrto,exporter:typeof exportAll})"
                    ) {
                        result.set(it)
                        latch.countDown()
                    }
                }, 1500)
            }
            assertTrue("WebView did not answer JavaScript probe", latch.await(25, TimeUnit.SECONDS))
            val json = result.get() ?: ""
            assertTrue("Canonical v2.3 HTML did not load: $json", json.contains("OrtoGestión Pro v2.3"))
            assertTrue("Application document is not ready: $json", json.contains("complete") || json.contains("interactive"))
            assertTrue("Core clinical calculator is unavailable: $json", json.contains("calc") && json.contains("function"))
            assertTrue("Backup export function is unavailable: $json", json.contains("exporter") && json.contains("function"))
        } finally {
            scenario.close()
        }
    }

    @Test
    fun clinicalCalculatorsReturnExpectedResults() {
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            val result = AtomicReference<String>()
            val latch = CountDownLatch(1)
            scenario.onActivity { activity ->
                val webView = webViewOf(activity)
                webView.postDelayed({
                    webView.evaluateJavascript(
                        """JSON.stringify({par:calcPAR({crowdSup:2,crowdInf:3,oj:1,ob:2,mid:1,bucal:2}),abo:calcABO({a1:1,a2:1,a3:1,a4:1,a5:1,a6:1,a7:1,a8:1},{b1:2,b2:2,b3:2,b4:2,b5:2,b6:2,b7:2,b8:2}),z:classifyZ(125,100,10,2)})"""
                    ) {
                        result.set(it)
                        latch.countDown()
                    }
                }, 1500)
            }
            assertTrue("Clinical calculator probe timed out", latch.await(25, TimeUnit.SECONDS))
            val json = result.get() ?: ""
            assertTrue("PAR calculation failed: $json", json.contains("par") && json.contains("21"))
            assertTrue("ABO calculation failed: $json", json.contains("total") && json.contains("24"))
            assertTrue("Z-score classification failed: $json", json.contains("fuera") && json.contains("2.5"))
        } finally {
            scenario.close()
        }
    }

    @Test
    fun encryptedIndexedDbRoundTripsPatientAndImage() {
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            val result = AtomicReference<String>()
            val latch = CountDownLatch(1)
            scenario.onActivity { activity ->
                val webView = webViewOf(activity)
                webView.postDelayed({
                    val javascript = """window.__ogCiResult=null;(async()=>{let originalKey=cryptoKey;let outcome={};try{await IDBP;cryptoKey=await generateDEK();const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jFZsAAAAASUVORK5CYII=';const patient={id:'ci-test-'+Date.now(),nombre:'Paciente de prueba',imagenes:[{id:'img-1',tipo:'rx',dataUrl:image}],mediciones:[],visitas:[],tratamientos:[]};await saveData({schema:SCHEMA_VERSION,pacientes:[patient],productos:[],movimientos:[],plantillas:[]});const stored=await idbReadRecord('main');const restored=await loadData();const found=restored.pacientes.find(p=>p.id===patient.id);outcome={indexedDb:!!(await IDBP),patientRoundTrip:!!found&&found.nombre===patient.nombre,imageRoundTrip:!!(found&&found.imagenes&&found.imagenes[0]&&found.imagenes[0].dataUrl&&found.imagenes[0].dataUrl.startsWith('data:image/png;base64,')),encryptedAtRest:typeof stored==='string'&&!stored.includes('Paciente de prueba')};}catch(e){outcome={error:String(e&&e.message||e)};}finally{try{if(cryptoKey)await saveData({schema:SCHEMA_VERSION,pacientes:[],productos:[],movimientos:[],plantillas:[]});}catch(e){outcome.cleanupError=String(e&&e.message||e);}cryptoKey=originalKey;}return JSON.stringify(outcome);})().then(v=>{window.__ogCiResult=v;},e=>{window.__ogCiResult=JSON.stringify({error:String(e)});});"""
                    webView.evaluateJavascript(javascript, null)
                    val deadline = System.currentTimeMillis() + 35000
                    val poller = object : Runnable {
                        override fun run() {
                            webView.evaluateJavascript("window.__ogCiResult || null") { value ->
                                if (value != null && value != "null") {
                                    result.set(value)
                                    latch.countDown()
                                } else if (System.currentTimeMillis() >= deadline) {
                                    result.set("TIMEOUT")
                                    latch.countDown()
                                } else {
                                    webView.postDelayed(this, 250)
                                }
                            }
                        }
                    }
                    webView.postDelayed(poller, 250)
                }, 1500)
            }
            assertTrue("Encrypted IndexedDB probe timed out", latch.await(40, TimeUnit.SECONDS))
            val encoded = result.get() ?: ""
            val payload = try {
                val decoded = JSONTokener(encoded).nextValue() as? String ?: encoded
                JSONObject(decoded)
            } catch (e: Exception) {
                throw AssertionError("Invalid persistence probe response: $encoded", e)
            }
            assertTrue("IndexedDB was unavailable: $payload", payload.optBoolean("indexedDb"))
            assertTrue("Patient did not survive encrypted save/reload: $payload", payload.optBoolean("patientRoundTrip"))
            assertTrue("Encrypted image did not survive save/reload: $payload", payload.optBoolean("imageRoundTrip"))
            assertTrue("Patient data was not encrypted at rest: $payload", payload.optBoolean("encryptedAtRest"))
            assertTrue("Test cleanup failed: $payload", !payload.has("cleanupError"))
        } finally {
            scenario.close()
        }
    }
}
