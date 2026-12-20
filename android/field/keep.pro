-keepattributes *Annotation*
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.firstrate.parts.estimates.HQMessaging$Startup { *; }
-keep class com.firstrate.parts.estimates.HQMessaging { *; }
