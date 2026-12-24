# BiggerBumpin for iPhone and iPad

Scans the code on the TV and shows the phone controller full screen, with vibration and no screen sleep. The game still runs on the laptop, and the controller itself is `public/pad`, so changes there need no new app build.

To send a build to TestFlight, raise `CURRENT_PROJECT_VERSION` in the Xcode project, then from this folder:

```
xcodebuild -project BiggerBumpin.xcodeproj -scheme BiggerBumpin -destination 'generic/platform=iOS' -archivePath build/BiggerBumpin.xcarchive -allowProvisioningUpdates archive
xcodebuild -exportArchive -archivePath build/BiggerBumpin.xcarchive -exportOptionsPlist ExportOptions.plist -exportPath build/upload -allowProvisioningUpdates
```
