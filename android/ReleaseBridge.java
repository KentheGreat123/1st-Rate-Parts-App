package com.firstrate.parts.estimates;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

final class ReleaseBridge {
    private final Activity activity;
    ReleaseBridge(Activity activity) { this.activity = activity; }

    @JavascriptInterface public int installed() {
        try {
            return activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
        } catch (android.content.pm.PackageManager.NameNotFoundException e) {
            return Integer.MAX_VALUE;
        }
    }

    @JavascriptInterface public void open(String url) {
        if (url == null || !url.matches("https://(drive\\.google\\.com/file/d/[A-Za-z0-9_-]+/view(\\?usp=[A-Za-z0-9_-]+)?|github\\.com/KentheGreat123/1st-Rate-Parts-App/releases/download/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+\\.apk)")) return;
        activity.runOnUiThread(() -> {
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
            } catch (RuntimeException e) {
                Toast.makeText(activity, "Cannot open download. Contact the office.", Toast.LENGTH_LONG).show();
            }
        });
    }
}
