package com.fiercespeed.closingtheloops;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

// Only local app assets, Firebase authentication and the production API.
public final class MainActivity extends Activity {
    private static final String HOME = "https://appassets.androidplatform.net/index.html";
    private WebView browser;
    private ValueCallback<Uri[]> chooser;
    private PermissionRequest microphone;
    private static final int AUDIO_PERMISSION = 31;
    private static final String RECORD = android.Manifest.permission.RECORD_AUDIO;
    private static final int NOTIFICATION_PERMISSION = 52;
    private boolean pendingToken;
    private void readToken() {
        try {
            com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken()
                .addOnCompleteListener(task->returnToken(task.isSuccessful()?task.getResult():""));
        } catch (IllegalStateException e) { returnToken(""); }
    }
    private void returnToken(String token) {
        pendingToken=false;
        if (!isDestroyed() && HOME.equals(browser.getUrl()) && token!=null)
            browser.evaluateJavascript("window.receivePushToken?.("+JSONObject.quote(token)+")",null);
    }
    private String backup;
    private String share;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
        browser = new WebView(this);
        setContentView(browser);
        browser.setOnApplyWindowInsetsListener((v, i) -> {
            v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),
                         i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
            return i;
        });
        WebSettings settings = browser.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        browser.addJavascriptInterface(new BackupWriter(), "LoopsNative");
        browser.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (request.isForMainFrame() && "https".equals(u.getScheme()) &&
                    "appassets.androidplatform.net".equals(u.getAuthority()) &&
                    u.getPath()!=null && u.getPath().matches("/(terms|privacy|about|delete-account)[.]html")) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://todo-c739d.web.app"+u.getPath())));
                    } catch (android.content.ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this,"Open todo-c739d.web.app in a browser.",Toast.LENGTH_LONG).show();
                    }
                    return true;
                }
                return !HOME.equals(u.toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                Uri u = request.getUrl();
                String path = u.getPath();
                if ("https".equals(u.getScheme()) && "appassets.androidplatform.net".equals(u.getAuthority())
                    && path!=null && path.matches("/[a-z0-9-]+[.](html|css|js|svg|webmanifest)")) {
                    String type = path.endsWith(".js") ? "text/javascript" : path.endsWith(".css") ? "text/css" :
                        path.endsWith(".svg") ? "image/svg+xml" : path.endsWith(".webmanifest") ? "application/manifest+json" : "text/html";
                    try { return new WebResourceResponse(type,"UTF-8",getAssets().open(path.substring(1))); }
                    catch(IOException ignored) {}
                }
                if ("https".equals(u.getScheme()) && path != null &&
                    (("identitytoolkit.googleapis.com".equals(u.getAuthority()) && path.startsWith("/v1/accounts:")) ||
                     ("todo-c739d.web.app".equals(u.getAuthority()) && path.startsWith("/api/v1/")))) return null;
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (HOME.equals(url) && share!=null) {
                    v.evaluateJavascript("window.receiveText("+JSONObject.quote(share)+")",null);
                    share=null;
                }
            }
        });
        browser.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                String[] requested = request.getResources();
                if (!trustedMicrophoneOrigin(request) || requested.length != 1 ||
                    !PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(requested[0]) || microphone != null) {
                    request.deny();
                    return;
                }
                if (checkSelfPermission(RECORD)==android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                } else {
                    microphone=request;
                    requestPermissions(new String[]{RECORD}, AUDIO_PERMISSION);
                }
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest request) {
                if (request==microphone) microphone=null;
            }
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p) {
                if(chooser!=null) chooser.onReceiveValue(null);
                chooser=cb;
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),1);
                return true;
            }
        });
        if (saved==null && Intent.ACTION_SEND.equals(getIntent().getAction())) {
            share=getIntent().getStringExtra(Intent.EXTRA_TEXT);
        }
        browser.loadUrl(HOME);
    }

    private boolean trustedMicrophoneOrigin(PermissionRequest request) {
        Uri origin=request.getOrigin();
        return HOME.equals(browser.getUrl()) && "https".equals(origin.getScheme()) &&
            "appassets.androidplatform.net".equals(origin.getAuthority());
    }
    @Override public void onRequestPermissionsResult(int code,String[] names,int[] results) {
        super.onRequestPermissionsResult(code,names,results);
        if (code==NOTIFICATION_PERMISSION) {
            if (results.length==1 && results[0]==android.content.pm.PackageManager.PERMISSION_GRANTED) readToken();
            else returnToken("");
            return;
        }
        if (code!=AUDIO_PERMISSION || microphone==null) return;
        PermissionRequest request=microphone;
        microphone=null;
        if (trustedMicrophoneOrigin(request) && results.length==1 &&
                results[0]==android.content.pm.PackageManager.PERMISSION_GRANTED) {
            request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        } else request.deny();
    }

    private final class BackupWriter {
        @JavascriptInterface public void pushToken(boolean enabling) {
            runOnUiThread(()->{
                if (!HOME.equals(browser.getUrl()) || pendingToken) return;
                pendingToken=true;
                if (enabling && android.os.Build.VERSION.SDK_INT>=33 &&
                    checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},NOTIFICATION_PERMISSION);
                } else readToken();
            });
        }
        @JavascriptInterface public void save(String text) {
            runOnUiThread(()->{
                if(!HOME.equals(browser.getUrl()) || backup!=null)return;
                backup=text;
                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE,"closing-the-loops.json"),2);
            });
        }
    }
    @Override protected void onActivityResult(int request,int result,Intent intent) {
        super.onActivityResult(request,result,intent);
        Uri uri = result==RESULT_OK && intent!=null ? intent.getData() : null;
        if (uri!=null && !"content".equals(uri.getScheme()))uri=null;
        if(request==1 && chooser!=null){
            chooser.onReceiveValue(uri==null?null:new Uri[]{uri});
            chooser=null;
        }
        if(request==2 && backup!=null){
            if(uri!=null)try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){
                if(out==null)throw new IOException();
                out.write(backup.getBytes(StandardCharsets.UTF_8));
            }catch(IOException|SecurityException e){
                Toast.makeText(this,"Unable to save backup",Toast.LENGTH_LONG).show();
            }
            backup=null;
        }
    }
    @Override protected void onDestroy(){
        if(chooser!=null)chooser.onReceiveValue(null);
        if (microphone!=null) microphone.deny();
        browser.destroy();
        super.onDestroy();
    }
}
