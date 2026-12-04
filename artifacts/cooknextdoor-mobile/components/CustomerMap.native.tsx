import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { useColors } from '@/hooks/useColors';
import { resolveAssetUrl } from '@/lib/assetUrl';
import type { CustomerMapProps } from '@/lib/location';

// OpenStreetMap (Leaflet) inside a WebView, the same map tiles the website uses.
// The native Google map needed a Google Maps API key in the Android build;
// without one, opening any map closed the app.
const MUMBAI = { lat: 19.076, lng: 72.8777 };

export default function CustomerMap({ markers, userLocation }: CustomerMapProps) {
  const colors = useColors();

  const html = useMemo(() => {
    const data = {
      user: userLocation ? { lat: userLocation.lat, lng: userLocation.lng } : null,
      fallback: MUMBAI,
      colors: { dish: colors.primary, community: colors.shelfForeground, user: colors.accent, card: colors.card, text: colors.foreground, muted: colors.mutedForeground },
      markers: markers.map((m) => ({
        id: m.id, kind: m.kind, lat: m.lat, lng: m.lng, title: m.title,
        subtitle: m.subtitle ?? null, price: m.price ?? null,
        image: m.image ? resolveAssetUrl(m.image) : null,
        selectable: !!m.onSelect,
      })),
    };
    // JSON is embedded in a <script>; escape "<" so text can never close the tag.
    const json = JSON.stringify(data).replace(/</g, '\\u003c');
    return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
html,body,#map{margin:0;padding:0;height:100%;width:100%;font-family:-apple-system,Roboto,sans-serif}
.badge{display:inline-block;padding:4px 8px;border-radius:16px;border:2px solid #fff;color:#fff;font-weight:700;font-size:12px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25);transform:translate(-50%,-50%)}
.me{width:16px;height:16px;border-radius:8px;border:3px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.3);transform:translate(-50%,-50%)}
.pop img{width:100%;height:90px;object-fit:cover;border-radius:8px;margin-bottom:6px}
.pop .t{font-weight:700;font-size:14px}.pop .s{font-size:12px;margin-top:2px}.pop .a{font-weight:600;font-size:12px;margin-top:6px}
</style></head><body><div id="map"></div><script>
(function(){
var d=${json};
var map=L.map('map',{zoomControl:true,attributionControl:true});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
function send(m){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(m));}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
var pts=[];
if(d.user){
  var me=el('div','me');me.style.background=d.colors.user;
  L.marker([d.user.lat,d.user.lng],{icon:L.divIcon({html:me.outerHTML,className:'',iconSize:[0,0]}),zIndexOffset:1000}).addTo(map);
  pts.push([d.user.lat,d.user.lng]);
}
d.markers.forEach(function(m){
  var color=m.kind==='dish'?d.colors.dish:d.colors.community;
  if(m.kind==='dish')L.circle([m.lat,m.lng],{radius:350,color:color,weight:1,fillColor:color,fillOpacity:.12}).addTo(map);
  var b=el('div','badge',m.price!=null?'\\u20B9'+m.price+'+':m.title);b.style.background=color;
  var mk=L.marker([m.lat,m.lng],{icon:L.divIcon({html:b.outerHTML,className:'',iconSize:[0,0]})}).addTo(map);
  var p=el('div','pop');
  if(m.image){var im=el('img');im.src=m.image;p.appendChild(im);}
  var t=el('div','t',m.title);t.style.color=d.colors.text;p.appendChild(t);
  if(m.subtitle){var s=el('div','s',m.subtitle);s.style.color=d.colors.muted;p.appendChild(s);}
  if(m.selectable){var a=el('div','a','View details');a.style.color=d.colors.dish;p.appendChild(a);
    p.addEventListener('click',function(){send({type:'select',id:m.id,kind:m.kind});});}
  mk.bindPopup(p,{maxWidth:220,minWidth:160});
  pts.push([m.lat,m.lng]);
});
if(pts.length>1)map.fitBounds(pts,{padding:[40,40]});
else if(pts.length===1)map.setView(pts[0],14);
else map.setView([d.fallback.lat,d.fallback.lng],12);
})();
</script></body></html>`;
  }, [markers, userLocation, colors]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type?: string; id?: number; kind?: string };
      if (msg.type !== 'select') return;
      const m = markers.find((x) => x.id === msg.id && x.kind === msg.kind);
      m?.onSelect?.(m.id);
    } catch {
      // ignore malformed messages
    }
  };

  return (
    <View style={styles.wrap}>
      <WebView
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://cooknextdoor.app/' }}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        style={styles.map}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, width: '100%', height: '100%', borderRadius: 16, overflow: 'hidden' },
  map: { flex: 1, backgroundColor: 'transparent' },
});
