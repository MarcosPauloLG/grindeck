package com.grindeck.celular;

import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    // Android 17 (API 37): para falar com o PC na rede de casa o app precisa da
    // permissão "rede local". Sem ela, toda conexão com 192.168.x.x falha.
    private static final String REDE_LOCAL = "android.permission.ACCESS_LOCAL_NETWORK";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (Build.VERSION.SDK_INT >= 37
                && ContextCompat.checkSelfPermission(this, REDE_LOCAL) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[] { REDE_LOCAL }, 4781);
        }
    }
}
