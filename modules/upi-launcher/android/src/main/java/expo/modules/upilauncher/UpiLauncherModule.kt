package expo.modules.upilauncher

import android.content.Intent
import androidx.core.net.toUri
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.toCodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val REQUEST_CODE = 7102

class UpiLauncherModule : Module() {
  private var pendingPromise: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("UpiLauncher")

    AsyncFunction("launchPackageUri") { uri: String, packageName: String, promise: Promise ->
      if (pendingPromise != null) {
        promise.reject("E_UPI_ACTIVE", "A UPI payment activity is already open.", null)
        return@AsyncFunction
      }

      val intent = Intent(Intent.ACTION_VIEW, uri.toUri()).apply {
        setPackage(packageName)
      }

      try {
        appContext.throwingActivity.startActivityForResult(intent, REQUEST_CODE)
        pendingPromise = promise
      } catch (e: Throwable) {
        promise.reject(e.toCodedException())
      }
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != REQUEST_CODE) {
        return@OnActivityResult
      }
      pendingPromise?.resolve(payload.resultCode)
      pendingPromise = null
    }
  }
}
