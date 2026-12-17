# 工时记 1.1 安卓工程（WebView 壳 + 提醒通知）

用 Android Studio 打开本目录，或在仓库根目录用 `bash build-apk.sh` 直接构建（需要 JDK 21、Python 3、Android SDK Platform 34 和 Build Tools 34.0.0）。

工程里的 `app/src/main/assets/index.html` 就是完整的 1.1 单文件网页，由根目录的 `bash build-src/build.sh` 生成；修改网页代码请改 `build-src/`，不要直接改这个资源文件。

## 脱敏说明

本目录**不含签名密钥、密码和本机配置**。`local.properties`、`*.jks`、`*.keystore`、`*.p12`、`.gradle/`、`build/` 要么已被 `.gitignore` 忽略，要么没有随仓库提交；**请勿把签名文件、`local.properties` 或构建缓存提交到公开仓库**。需要原签名打包时，在本机按 `app/build.gradle` 里 `gongshi.storeFile`、`gongshi.storePassword`、`gongshi.keyAlias`、`gongshi.keyPassword` 的字段名配置 `local.properties` 即可。

## 版本与包名

- applicationId：`com.deepseekharness.gongshiji`（与 1.0 相同，同签名可直接覆盖升级）
- versionName `1.1`，versionCode `3`
- minSdk 24，targetSdk 34
- 权限：`VIBRATE`、`POST_NOTIFICATIONS`、`RECEIVE_BOOT_COMPLETED`（不申请网络权限）
