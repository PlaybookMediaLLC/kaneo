import 'dart:convert';

import 'configuration.dart';

class QuillsWidgetPage {
  static const channelName = 'QuillsFlutter';

  static const events = [
    'ready',
    'open',
    'close',
    'identify',
    'unread',
    'presence',
    'statechange',
    'email-submitted',
    'conversation:started',
    'message:sent',
    'agent:handoff',
    'post:created',
    'vote',
    'comment:created',
    'announcement',
    'error',
  ];

  static String html(QuillsConfiguration config, {String theme = 'auto'}) {
    final init = <String, Object?>{
      'container': '#quills',
      'announcements': 'none',
      'mode': config.mode == QuillsMode.support ? 'support' : 'full',
      'initialView': config.mode == QuillsMode.support ? 'chat' : 'home',
      'theme': theme,
      if (config.locale != null) 'locale': config.locale,
      if (config.baseUrl != null) 'baseUrl': config.webViewBaseUrl,
    };
    final src = _escapeAttr(config.sdkScriptUrl);
    return '''
<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>html,body,#quills{margin:0;padding:0;height:100%;background:transparent}</style>
</head><body><div id="quills"></div>
<script src="$src"></script>
<script>(function(){
var ch=window.$channelName;
function send(t,p){if(ch&&ch.postMessage)ch.postMessage(JSON.stringify({type:t,payload:p===undefined?null:p}));}
if(typeof window.Quills!=="function")return send("error",{code:"sdk_unavailable",message:"Widget script failed to load"});
${_safeJson(events)}.forEach(function(n){window.Quills("on",n,function(p){send(n,p);});});
window.quillsFlutter={
  identify:function(t){window.Quills("identify",t?{ssoToken:t}:undefined);},
  open:function(o){window.Quills("open",o);},
  setTheme:function(v){window.Quills("setTheme",v);},
  setLocale:function(v){window.Quills("setLocale",v);},
  metadata:function(p){window.Quills("metadata",p);},
  logout:function(c){if(c)window.Quills("destroy",{clearConversationData:true});else window.Quills("logout");}
};
window.Quills("init",${_safeJson(init)});
})();</script></body></html>
''';
  }

  static String identifyScript(String? token) =>
      'window.quillsFlutter&&window.quillsFlutter.identify(${_safeJson(token)});';

  static String _safeJson(Object? value) => jsonEncode(value)
      .replaceAll('<', '\\u003c')
      .replaceAll('>', '\\u003e')
      .replaceAll('&', '\\u0026')
      .replaceAll('\u2028', '\\u2028')
      .replaceAll('\u2029', '\\u2029');

  static String _escapeAttr(String value) => value
      .replaceAll('&', '&amp;')
      .replaceAll('"', '&quot;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');
}
