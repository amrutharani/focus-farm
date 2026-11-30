package expo.modules.focusblocker

import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Context
import android.content.Intent
import android.os.SystemClock
import android.provider.Settings
import android.view.accessibility.AccessibilityManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FocusBlockerModule : Module() {
  private fun context(): Context = appContext.reactContext ?: throw IllegalStateException("Focus Farm is still opening")
  private fun permission(context: Context): Boolean {
    val manager = context.getSystemService(Context.ACCESSIBILITY_SERVICE) as AccessibilityManager
    return manager.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK).any {
      val service = it.resolveInfo.serviceInfo
      service.packageName == context.packageName && service.name == FocusBlockerService::class.java.name
    }
  }

  override fun definition() = ModuleDefinition {
    Name("FocusFarmBlocker")
    AsyncFunction("getStatus") {
      val ctx = context()
      mapOf("permissionGranted" to permission(ctx), "active" to (permission(ctx) && FocusBlockerService.connected && BlockerState.remaining(ctx) > 0),
        "serviceRunning" to FocusBlockerService.connected, "selectedCount" to BlockerState.prefs(ctx).getStringSet("packages", emptySet())!!.size)
    }
    AsyncFunction("listApps") { BlockerState.apps(context()) }
    AsyncFunction("openSettings") {
      val ctx = context()
      check(BlockerState.prefs(ctx).getBoolean("consented", false)) { "Please read and accept the app-blocking explanation first." }
      // Use the public action: service-detail deep links can be private or denied on Samsung.
      try {
        ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (_: android.content.ActivityNotFoundException) {
        ctx.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      } catch (_: SecurityException) {
        ctx.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }
    AsyncFunction("setFocusState") { sessionId: String?, deadline: Double, enabled: Boolean, packages: List<String>, consented: Boolean ->
      val ctx = context()
      val state = BlockerState.prefs(ctx)
      val safe = BlockerState.protectedPackages(ctx)
      val selected = packages.filter { it.matches(Regex("[A-Za-z0-9_]+(\\.[A-Za-z0-9_]+)+")) && !safe.contains(it) }.take(250).toSet()
      val remaining = if (deadline.isFinite()) (deadline.toLong() - System.currentTimeMillis()).coerceIn(0L, 7200000L) else 0L
      val canRun = enabled && consented && permission(ctx) && selected.isNotEmpty() && sessionId != null && state.getString("exit_session", null) != sessionId
      check(state.edit().putBoolean("enabled", enabled).putBoolean("consented", consented)
        .putStringSet("packages", selected).putString("session", sessionId).putInt("boot", BlockerState.boot(ctx))
        .putLong("until_elapsed", if (canRun && remaining > 0) SystemClock.elapsedRealtime() + remaining else 0L).commit())
    }
    AsyncFunction("getPendingExit") {
      val state = BlockerState.prefs(context())
      state.getString("exit_session", null)?.let { mapOf("sessionId" to it, "endedAt" to state.getLong("exit_at", 0L)) }
    }
    AsyncFunction("acknowledgeExit") { id: String ->
      val state = BlockerState.prefs(context())
      if (state.getString("exit_session", null) == id)
        check(state.edit().remove("exit_session").remove("exit_at").commit())
    }
  }
}
