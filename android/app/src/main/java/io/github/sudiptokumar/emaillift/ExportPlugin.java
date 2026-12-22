package io.github.sudiptokumar.emaillift;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(
    name = "EmailLiftExport",
    permissions = @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
)
public class ExportPlugin extends Plugin {

    private String pendingContent;
    private String pendingFilename;
    private String pendingMimeType;

    @PluginMethod
    public void saveFile(PluginCall call) {
        pendingContent = call.getString("content", "");
        pendingFilename = call.getString("filename", "emaillift-emails.txt");
        pendingMimeType = call.getString("mimeType", "text/plain");
        if (
            Build.VERSION.SDK_INT >= 33 &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("notifications", call, "notificationPermissionResult");
        } else {
            openSaveDialog(call);
        }
    }

    @PermissionCallback
    private void notificationPermissionResult(PluginCall call) {
        openSaveDialog(call);
    }

    private void openSaveDialog(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(pendingMimeType);
        intent.putExtra(Intent.EXTRA_TITLE, pendingFilename);
        startActivityForResult(call, intent, "saveResult");
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("cancelled");
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("cancelled");
            return;
        }
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
            if (output == null) throw new IllegalStateException("No output stream");
            output.write(pendingContent.getBytes(StandardCharsets.UTF_8));
            output.flush();
        } catch (Exception error) {
            call.reject("Could not save file");
            return;
        }
        showSavedNotification(uri);
        JSObject response = new JSObject();
        response.put("saved", true);
        response.put("filename", pendingFilename);
        call.resolve(response);
    }

    private void showSavedNotification(Uri uri) {
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        if (manager == null) return;
        String channelId = "downloads";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                channelId,
                "Downloads",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("EmailLift export notifications");
            manager.createNotificationChannel(channel);
        }
        Intent openIntent = new Intent(Intent.ACTION_VIEW);
        openIntent.setDataAndType(uri, pendingMimeType);
        openIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        PendingIntent pendingIntent = PendingIntent.getActivity(
            getContext(),
            1001,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), channelId)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("EmailLift export saved")
            .setContentText(pendingFilename)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(pendingFilename + " saved"))
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try {
            NotificationManagerCompat.from(getContext()).notify(1001, builder.build());
        } catch (SecurityException ignored) {}
    }
}
