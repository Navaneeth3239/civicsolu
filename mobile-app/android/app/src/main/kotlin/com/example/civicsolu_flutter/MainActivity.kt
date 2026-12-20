package com.example.civicsolu_flutter

import android.app.job.JobInfo
import android.app.job.JobScheduler
import android.content.ComponentName
import android.content.Context
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    private val channelName = "com.example.civicsolu_flutter/bg_push"

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                val prefs = applicationContext.getSharedPreferences(
                    JobAlertService.PREFS_NAME,
                    Context.MODE_PRIVATE
                )
                val scheduler = applicationContext.getSystemService(Context.JOB_SCHEDULER_SERVICE) as JobScheduler
                when (call.method) {
                    "startBackgroundJobAlerts" -> {
                        val apiBase = call.argument<String>("apiBase") ?: ""
                        val accessToken = call.argument<String>("accessToken") ?: ""
                        prefs.edit()
                            .putString(JobAlertService.KEY_API_BASE, apiBase)
                            .putString(JobAlertService.KEY_ACCESS_TOKEN, accessToken)
                            .apply()

                        val component = ComponentName(applicationContext, JobAlertService::class.java)
                        val info = JobInfo.Builder(JobAlertService.JOB_ID, component)
                            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                            .setPeriodic(15 * 60 * 1000L)
                            .setPersisted(true)
                            .build()
                        scheduler.schedule(info)
                        result.success(true)
                    }
                    "stopBackgroundJobAlerts" -> {
                        prefs.edit().remove(JobAlertService.KEY_ACCESS_TOKEN).apply()
                        scheduler.cancel(JobAlertService.JOB_ID)
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
