import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, AppState, Linking, StyleSheet, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {WebView, type WebViewMessageEvent} from 'react-native-webview';
import {gardenHtml} from './generated/garden';
import {createMobileDocument, mobileStorageKey} from './generated/mobile-document';

export default function App() {
  const [initial, setInitial] = useState<{value:string|null}|null>(null);
  const [storageError, setStorageError] = useState('');
  const web = useRef<WebView<object>>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const storageReady = useRef(false);
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(mobileStorageKey).then(value => {if(mounted){storageReady.current=true;setInitial({value});}}).catch(() => {
      if(mounted){setStorageError('Saved sessions could not be opened. Reopen the app to retry; this visit won’t overwrite them.');setInitial({value:null});}
    });
    const listener = AppState.addEventListener('change', state => {
      const visible = state === 'active';
      web.current?.injectJavaScript(`document.dispatchEvent(new Event('visibilitychange'));${visible ? '' : "window.dispatchEvent(new Event('pagehide'));"}true;`);
    });
    return () => {mounted=false;listener.remove();};
  }, []);
  const source = useMemo(() => initial ? {html:createMobileDocument(gardenHtml, initial.value),baseUrl:'https://little-pause.local/'} : null, [initial]);
  function save(event:WebViewMessageEvent) {
    if(!storageReady.current)return;
    try {
      const data=JSON.parse(event.nativeEvent.data);
      if(data.type!=='save'||data.key!==mobileStorageKey||(data.value!==null&&typeof data.value!=='string'))return;
      // Queue writes so older countdown snapshots cannot overwrite a newer session.
      queue.current=queue.current.then(async()=>{if(data.value===null)await AsyncStorage.removeItem(mobileStorageKey);else await AsyncStorage.setItem(mobileStorageKey,data.value);}).catch(()=>setStorageError('Your device could not save the latest session. Keep the app open.'));
    } catch {/* Ignore non-storage messages from the page. */}
  }
  return <SafeAreaProvider><SafeAreaView style={styles.page} edges={['top','bottom','left','right']}>
    <StatusBar style="dark"/>
    {storageError ? <Text accessibilityRole="alert" style={styles.error}>{storageError}</Text> : null}
    {source ? <WebView<object> ref={web} style={styles.web} source={source} originWhitelist={['*']} onMessage={save}
      javaScriptEnabled domStorageEnabled scrollEnabled nestedScrollEnabled
      allowFileAccess={false} mixedContentMode="never" setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={request=>{
        if(request.url==='about:blank'||request.url.startsWith('https://little-pause.local/'))return true;
        if(request.isTopFrame && /^https?:/.test(request.url))void Linking.openURL(request.url).catch(()=>{});
        return false;
      }}
    /> : <View style={styles.loading}><ActivityIndicator color="#b25d45"/><Text style={styles.label}>The cats are getting comfortable…</Text></View>}
  </SafeAreaView></SafeAreaProvider>;
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#fff4eb'},web:{flex:1,backgroundColor:'#fff4eb'},loading:{flex:1,alignItems:'center',justifyContent:'center',gap:16},label:{color:'#8d7064',fontSize:13},error:{padding:12,color:'#91452f',backgroundColor:'#fce7d9',fontSize:12}});
