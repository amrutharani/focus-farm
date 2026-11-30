package expo.modules.focusblocker

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.SystemClock
import android.provider.Settings
import android.telecom.TelecomManager

internal object BlockerState {
  fun prefs(context: Context) = context.getSharedPreferences("focus_farm_blocker", Context.MODE_PRIVATE)
  fun boot(context: Context) = Settings.Global.getInt(context.contentResolver, Settings.Global.BOOT_COUNT, -1)

  // Wall time belongs to the timer database; enforcement uses monotonic time and expires on reboot.
  fun remaining(context: Context): Long {
    val state = prefs(context)
    if (!state.getBoolean("enabled", false) || !state.getBoolean("consented", false)) return 0L
    val id = state.getString("session", null) ?: return 0L
    if (state.getString("exit_session", null) == id || state.getInt("boot", -2) != boot(context)) return 0L
    return (state.getLong("until_elapsed", 0L) - SystemClock.elapsedRealtime()).coerceAtLeast(0L)
  }

  fun protectedPackages(context: Context): Set<String> {
    val pm = context.packageManager
    val safe = mutableSetOf(context.packageName, "android", "com.android.settings", "com.android.systemui",
      "com.android.phone", "com.android.server.telecom", "com.android.dialer", "com.google.android.dialer",
      "com.android.contacts", "com.google.android.contacts", "com.samsung.android.dialer",
      "com.samsung.android.app.contacts", "com.samsung.android.incallui", "com.android.incallui",
      "com.android.permissioncontroller", "com.google.android.permissioncontroller", "com.android.packageinstaller",
      "com.google.android.packageinstaller", "com.android.emergency", "com.google.android.apps.safetyhub")
    val intents = listOf(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME),
      Intent(Intent.ACTION_DIAL, android.net.Uri.parse("tel:")), Intent(Settings.ACTION_SETTINGS),
      Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_CONTACTS),
      Intent(Intent.ACTION_VIEW).setType("vnd.android.cursor.dir/contact"))
    intents.forEach { intent ->
      pm.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY).forEach { safe.add(it.activityInfo.packageName) }
    }
    (context.getSystemService(Context.TELECOM_SERVICE) as? TelecomManager)?.defaultDialerPackage?.let { safe.add(it) }
    Settings.Secure.getString(context.contentResolver, Settings.Secure.DEFAULT_INPUT_METHOD)?.substringBefore('/')?.let { safe.add(it) }
    return safe
  }

  fun apps(context: Context): List<Map<String, Any>> {
    val safe = protectedPackages(context)
    return context.packageManager.queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
      .distinctBy { it.activityInfo.packageName }
      .map { mapOf<String, Any>("packageName" to it.activityInfo.packageName,
        "name" to it.loadLabel(context.packageManager).toString(), "protected" to safe.contains(it.activityInfo.packageName)) }
      .sortedBy { (it["name"] as String).lowercase() }
  }

  fun end(context: Context) {
    val state = prefs(context)
    if (remaining(context) <= 0) return
    // Persist before opening React Native. It must cancel this exact session before any recovery/reward.
    check(state.edit().putString("exit_session", state.getString("session", null))
      .putLong("exit_at", System.currentTimeMillis()).putLong("until_elapsed", 0L).commit())
  }
}
