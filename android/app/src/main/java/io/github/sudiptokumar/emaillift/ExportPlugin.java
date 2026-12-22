package io.github.sudiptokumar.emaillift;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(
    name = "EmailLiftExport",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }),
        @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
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
            requestPermissionForAlias("notifications", call, "permissionResult");
        } else if (
            Build.VERSION.SDK_INT < 29 && getPermissionState("storage") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("storage", call, "permissionResult");
        } else {
            download(call);
        }
    }

    @PermissionCallback
    private void permissionResult(PluginCall call) {
        if (
            Build.VERSION.SDK_INT < 29 && getPermissionState("storage") != PermissionState.GRANTED
        ) {
            call.reject("Storage permission needed for download");
            return;
        }
        download(call);
    }

    private void download(PluginCall call) {
        try {
            Uri uri = Build.VERSION.SDK_INT >= 29 ? downloadModern() : downloadLegacy();
            showDownloadNotification(uri);
            JSObject response = new JSObject();
            response.put("saved", true);
            response.put("filename", pendingFilename);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Download could not be saved");
        }
    }

    private Uri downloadModern() throws Exception {
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, pendingFilename);
        values.put(MediaStore.Downloads.MIME_TYPE, pendingMimeType);
        values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
        values.put(MediaStore.Downloads.IS_PENDING, 1);
        Uri uri = getContext()
            .getContentResolver()
            .insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) throw new IllegalStateException("No download uri");
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
            if (output == null) throw new IllegalStateException("No output stream");
            output.write(pendingContent.getBytes(StandardCharsets.UTF_8));
            output.flush();
        }
        values.clear();
        values.put(MediaStore.Downloads.IS_PENDING, 0);
        getContext().getContentResolver().update(uri, values, null, null);
        return uri;
    }

    private Uri downloadLegacy() throws Exception {
        File directory = Environment.getExternalStoragePublicDirectory(
            Environment.DIRECTORY_DOWNLOADS
        );
        if (!directory.exists()) directory.mkdirs();
        File file = new File(directory, pendingFilename);
        try (FileOutputStream output = new FileOutputStream(file)) {
            output.write(pendingContent.getBytes(StandardCharsets.UTF_8));
            output.flush();
        }
        return Uri.fromFile(file);
    }

    private void showDownloadNotification(Uri uri) {
        NotificationManager manager = getContext().getSystemService(NotificationManager.class);
        if (manager == null) return;
        String channelId = "downloads";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                channelId,
                "Downloads",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("EmailLift download notifications");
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
            .setSmallIcon(R.drawable.ic_stat_emaillift)
            .setContentTitle("Download complete")
            .setContentText(pendingFilename)
            .setStyle(
                new NotificationCompat.BigTextStyle().bigText(pendingFilename + " downloaded")
            )
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT);
        try {
            NotificationManagerCompat.from(getContext()).notify(1001, builder.build());
        } catch (SecurityException ignored) {}
    }
}
