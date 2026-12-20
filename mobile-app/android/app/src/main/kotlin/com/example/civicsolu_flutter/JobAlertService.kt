package com.example.civicsolu_flutter

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.job.JobParameters
import android.app.job.JobService
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class JobAlertService : JobService() {
    override fun onStartJob(params: JobParameters?): Boolean {
        Thread {
            var needsReschedule = false
            try {
                val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                val apiBase = prefs.getString(KEY_API_BASE, null)?.trim()?.trimEnd('/')
                val token = prefs.getString(KEY_ACCESS_TOKEN, null)?.trim()
                if (!apiBase.isNullOrEmpty() && !token.isNullOrEmpty()) {
                    val url = URL("$apiBase/notifications?page=1&page_size=10")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "GET"
                        connectTimeout = 10_000
                        readTimeout = 10_000
                        setRequestProperty("Authorization", "Bearer $token")
                        setRequestProperty("Accept", "application/json")
                    }

                    if (conn.responseCode in 200..299) {
                        val body = conn.inputStream.bufferedReader().use { it.readText() }
                        conn.disconnect()
                        val json = JSONObject(body)
                        val items = json.optJSONArray("items")
                        if (items != null) {
                            val seen = (prefs.getStringSet(KEY_SEEN_IDS, emptySet()) ?: emptySet()).toMutableSet()
                            for (i in 0 until items.length()) {
                                val item = items.optJSONObject(i) ?: continue
                                val id = item.optString("id", "")
                                val isRead = item.optBoolean("is_read", false)
                                val eventType = item.optString("event_type", "")
                                if (id.isEmpty() || isRead || seen.contains(id)) continue
                                if (eventType in setOf("new_job_available", "new_complaint", "escalation_alert")) {
                                    val title = item.optString("title", "New Job Available")
                                    val message = item.optString("message", "Tap to view job details.")
                                    showNotification(id.hashCode(), title, message)
                                    seen.add(id)
                                }
                            }
                            val trimmed = seen.toList().takeLast(100).toSet()
                            prefs.edit().putStringSet(KEY_SEEN_IDS, trimmed).apply()
                        }
                    } else {
                        conn.disconnect()
                        needsReschedule = true
                    }
                }
            } catch (_: Exception) {
                needsReschedule = true
            } finally {
                jobFinished(params, needsReschedule)
            }
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters?): Boolean = true

    private fun showNotification(notifId: Int, title: String, message: String) {
        val manager = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "CivicSolu Job Alerts",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "High-priority notifications for new service jobs and escalations."
                enableVibration(true)
            }
            manager.createNotificationChannel(channel)
        }

        val intent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(
            applicationContext,
            notifId,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        manager.notify(notifId, notification)
    }

    companion object {
        const val PREFS_NAME = "civicsolu_bg_push"
        const val KEY_API_BASE = "api_base"
        const val KEY_ACCESS_TOKEN = "access_token"
        const val KEY_SEEN_IDS = "seen_ids"
        const val CHANNEL_ID = "civicsolu_jobs"
        const val JOB_ID = 4201
    }
}
