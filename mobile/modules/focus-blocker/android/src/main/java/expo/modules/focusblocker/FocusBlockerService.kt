package expo.modules.focusblocker

import android.accessibilityservice.AccessibilityService
import android.content.SharedPreferences
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

class FocusBlockerService : AccessibilityService(), SharedPreferences.OnSharedPreferenceChangeListener {
  companion object {
    @Volatile var connected = false
      private set
  }
  private val handler = Handler(Looper.getMainLooper())
  private var overlay: View? = null
  private var clock: TextView? = null
  private var frontPackage: String? = null
  private var protectedApps = emptySet<String>()
  private val windowManager get() = getSystemService(WINDOW_SERVICE) as WindowManager
  private val tick = object : Runnable {
    override fun run() {
      val left = BlockerState.remaining(this@FocusBlockerService)
      if (left <= 0 || frontPackage == null || !BlockerState.prefs(this@FocusBlockerService).getStringSet("packages", emptySet())!!.contains(frontPackage!!)) hide()
      else {
        val seconds = (left + 999) / 1000
        clock?.text = "%02d:%02d".format(seconds / 60, seconds % 60)
        handler.postDelayed(this, 250)
      }
    }
  }

  override fun onServiceConnected() {
    connected = true
    protectedApps = BlockerState.protectedPackages(this)
    BlockerState.prefs(this).registerOnSharedPreferenceChangeListener(this)
  }
  override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
    val name = event.packageName?.toString() ?: return
    // Our own overlay also emits window events. Do not dismiss it in response to itself.
    if (name == packageName && overlay != null) return
    frontPackage = name
    if (BlockerState.remaining(this) <= 0 || protectedApps.contains(name) ||
      !BlockerState.prefs(this).getStringSet("packages", emptySet())!!.contains(name)) hide()
    else show()
  }
  override fun onSharedPreferenceChanged(prefs: SharedPreferences?, key: String?) {
    handler.post { if (BlockerState.remaining(this) <= 0) hide() }
  }
  private fun dp(value: Int) = (value * resources.displayMetrics.density).toInt()
  private fun hide() {
    handler.removeCallbacks(tick)
    overlay?.let { try { windowManager.removeView(it) } catch (_: IllegalArgumentException) {} }
    overlay = null
    clock = null
  }
  private fun openFarm() {
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      it.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK or android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP)
      try { startActivity(it); hide() } catch (_: RuntimeException) { /* Home and emergency exit stay available. */ }
    }
  }
  private fun show() {
    if (overlay != null) return
    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(dp(28), dp(32), dp(28), dp(32))
      setBackgroundColor(Color.parseColor("#fff6e9"))
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
    }
    fun text(value: String, size: Float, bold: Boolean = false): TextView = TextView(this).apply {
      text = value; textSize = size; gravity = Gravity.CENTER
      setTextColor(Color.parseColor("#403a32"))
      if (bold) setTypeface(typeface, Typeface.BOLD)
      setPadding(0, dp(10), 0, dp(10))
      container.addView(this, LinearLayout.LayoutParams(-1, -2))
    }
    text("focus farm.", 18f, true)
    text("Your garden is growing", 28f, true)
    val label = try { packageManager.getApplicationLabel(packageManager.getApplicationInfo(frontPackage!!, 0)).toString() } catch (_: Exception) { "This app" }
    text("$label can wait a little.\nCome back when your focus ends.", 17f)
    clock = text("", 48f, true)
    fun button(label: String, action: () -> Unit) {
      container.addView(Button(this).apply {
        text = label; isAllCaps = false; textSize = 16f
        setTextColor(Color.parseColor("#403a32"))
        background = GradientDrawable().apply { setColor(Color.parseColor("#f1d1bc")); cornerRadius = dp(16).toFloat() }
        setOnClickListener { action() }
      }, LinearLayout.LayoutParams(-1, dp(54)).apply { topMargin = dp(14) })
    }
    button("Back to Focus Farm") { openFarm() }
    button("Go to home screen") { if (performGlobalAction(GLOBAL_ACTION_HOME)) hide() }
    var confirmExit = false
    button("Emergency end session") {
      if (!confirmExit) {
        confirmExit = true
        text("End now? No coins, XP, or plant growth will be earned. Tap Emergency end session again to confirm.", 14f)
      } else {
        try { BlockerState.end(this); openFarm() } catch (_: RuntimeException) { text("Could not save the exit. Use Back to Focus Farm to end the session there.", 14f) }
      }
    }
    text("Phone, Contacts and Settings stay available. You can disable blocking in Android Accessibility settings.", 12f)
    val root = android.widget.ScrollView(this).apply { isFillViewport = true; setBackgroundColor(Color.parseColor("#fff6e9")); addView(container, android.view.ViewGroup.LayoutParams(-1, -2)) }
    val layout = WindowManager.LayoutParams(-1, -1, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE, PixelFormat.OPAQUE).apply { gravity = Gravity.CENTER }
    try {
      windowManager.addView(root, layout)
      overlay = root
      handler.post(tick)
    } catch (_: RuntimeException) { hide() }
  }
  override fun onInterrupt() { hide() }
  override fun onDestroy() {
    connected = false
    BlockerState.prefs(this).unregisterOnSharedPreferenceChangeListener(this)
    handler.removeCallbacksAndMessages(null)
    hide()
    super.onDestroy()
  }
}
