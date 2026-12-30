/**
 * "Add to Stay or Nay" for a laptop's bookmarks bar. It runs on the Airbnb page you're looking at
 * and only when you click it. On a home it sends that page's preview tags; on a wishlist or a
 * search it sends the links to the homes on screen.
 *
 * Written in old JavaScript on purpose. It gets squeezed into a link and runs on someone else's page.
 */
export function bookmarklet(origin: string): string {
  const code = `(function(){
var d=document,here=/\\/rooms\\/(?:plus\\/)?(\\d+)/,all=function(s){return [].slice.call(d.querySelectorAll(s))};
var meta=function(n){var e=d.querySelector('meta[property="og:'+n+'"]');return e?e.content:null};
var out;
if(here.test(location.pathname)){
out={text:location.href,page:{ogUrl:meta('url'),ogTitle:meta('title'),ogDescription:meta('description'),ogImage:meta('image'),
jsonLd:all('script[type="application/ld+json"]').slice(0,6).map(function(s){return s.textContent})}};
}else{
var urls=[];all('a[href*="/rooms/"]').forEach(function(a){var m=a.href.match(here),u=m&&'https://www.airbnb.com/rooms/'+m[1];
if(u&&a.getClientRects().length&&urls.indexOf(u)<0)urls.push(u)});
out={text:urls.slice(0,20).join(' ')};
}
if(!out.text){alert('Open a home, a wishlist or a search on Airbnb first.');return}
var to=${JSON.stringify(origin)}+'/add#'+encodeURIComponent(JSON.stringify(out));
if(!window.open(to,'stay-or-nay'))location.href=to;
})()`;
  return `javascript:${encodeURIComponent(code.replace(/\n/g, ''))}`;
}
