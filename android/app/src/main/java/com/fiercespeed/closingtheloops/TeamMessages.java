package com.fiercespeed.closingtheloops;

import android.app.*;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

// Never display arbitrary text supplied in a message, even in the foreground.
public final class TeamMessages extends FirebaseMessagingService {
    @Override public void onMessageReceived(RemoteMessage message) {
        if (!"request".equals(message.getData().get("type"))) return;
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = getSystemService(NotificationManager.class);
        if (manager == null || !manager.areNotificationsEnabled()) return;
        String channel = "team-requests";
        manager.createNotificationChannel(new NotificationChannel(channel,"Team requests",NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
        Notification alert = new Notification.Builder(this,channel)
                .setSmallIcon(R.drawable.loops)
                .setContentTitle("Closing the Loops")
                .setContentText("You have a team request to review. Sign in to see it.")
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setAutoCancel(true).setContentIntent(open).build();
        manager.notify(57,alert);
    }
}
