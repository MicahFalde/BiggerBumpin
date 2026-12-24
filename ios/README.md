# BiggerBumpin for iPhone and iPad

Scans the code on the TV and shows the phone controller full screen, with vibration and no screen sleep. The game still runs on the laptop, and the controller itself is `public/pad`, so changes there need no new app build.

**Status, December 23, 2026:** version 0.1.0 (build 1) builds, signs and passes a full walkthrough in the iPhone simulator. It has not been uploaded, and scanning, vibration and the local network prompt have not been tried on a real iPhone or iPad.

Before the first upload, the account owner creates the app once in App Store Connect (Apps, +, New App): iOS, bundle ID `com.micahfalde.biggerbumpin`, any SKU.

To send a build to TestFlight, sign in to Xcode with the Apple developer account. After the first upload, also raise `CURRENT_PROJECT_VERSION` in the Xcode project, then from this folder:

```
xcodebuild -project BiggerBumpin.xcodeproj -scheme BiggerBumpin -destination 'generic/platform=iOS' -archivePath build/BiggerBumpin.xcarchive -allowProvisioningUpdates archive
xcodebuild -exportArchive -archivePath build/BiggerBumpin.xcarchive -exportOptionsPlist ExportOptions.plist -exportPath build/upload -allowProvisioningUpdates
```

When Apple has processed the build, add testers under TestFlight in App Store Connect.
