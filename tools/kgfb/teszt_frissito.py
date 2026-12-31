"""Az önfrissítő próbája: régi bővítmény a lemezen, a KGFB_FRISS kicseréli a fájlokat, a bővítmény újraindul. A mappaválasztó helyett a böngésző saját tárhelye (OPFS) ad mappát; a lemezre írást a teszt végzi el ugyanabban a pillanatban."""
import json, os, pathlib, shutil, tempfile
from playwright.sync_api import sync_playwright
GY = pathlib.Path(__file__).resolve().parents[2]; EXT = GY / "bovitmeny/kgfb"; UJ = json.loads((EXT / "manifest.json").read_text())["version"]
jo = rossz = 0
def ok(f, n, r=""):
    global jo, rossz; jo += bool(f); rossz += not f; print("  ok   " if f else "  HIBA ", n, "" if f else r)
LAP = """<!doctype html><meta charset=utf-8><div id=jovahagyas></div><script src="kgfb-frissito.js"></script><script>
window.itt=null; var V={}; addEventListener('message',e=>{var u=e.data; if(!u||u.kgfb!=='bovitmeny')return; if(u.t==='itt')itt=u.verzio; if(u.t==='valasz'&&V[u.azon])V[u.azon](u)});
window.ping=()=>postMessage({kgfb:'oldal',t:'ping'},location.origin); window.jelek=[];
window.mappa=async(rossz)=>{var r=await navigator.storage.getDirectory(); var m=await r.getDirectoryHandle('kgfb-kitolto',{create:true}); var w=await(await m.getFileHandle('manifest.json',{create:true})).createWritable(); await w.write(JSON.stringify({name:rossz?'Más':'KGFB kitöltő – Csikós BL csapat',version:'1.0.0'})); await w.close(); var x=await(await m.getFileHandle('sajat.txt',{create:true})).createWritable(); await x.write('marad'); await x.close(); return m};
window.tart=async()=>{var m=await(await navigator.storage.getDirectory()).getDirectoryHandle('kgfb-kitolto'),o={}; for await(var [n,h] of m.entries())o[n]=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await(await h.getFile()).arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join(''); return o};
window.ind=async()=>{await lemezre(); return new Promise(k=>{var a='u'+Math.random(); V[a]=k; setTimeout(()=>k(null),2500); postMessage({kgfb:'oldal',t:'ujratolt',azon:a},location.origin)})};
window.fr=(k,v)=>KGFB_FRISS.frissit({verzio:v||itt,kattintas:k,indit:ind,jelez:s=>jelek.push(s)}).catch(e=>({mi:'hiba',kod:e.kod}));
</script>"""
with sync_playwright() as p:
    t = pathlib.Path(tempfile.mkdtemp()); d = t / "ext"; shutil.copytree(EXT, d); m = json.loads((d / "manifest.json").read_text()); m["version"] = "1.0.0"; (d / "manifest.json").write_text(json.dumps(m))
    rontott = {"be": False}; irt = []
    def lemez():
        irt.append(1)
        for f in EXT.iterdir(): shutil.copy(f, d / f.name)
    (t / "prof/Default").mkdir(parents=True); (t / "prof/Default/Preferences").write_text(json.dumps({"extensions": {"ui": {"developer_mode": True}}}))   # fejlesztői mód nélkül a böngésző az újraindított kicsomagolt bővítményt kikapcsolja
    b = p.chromium.launch_persistent_context(str(t / "prof"), channel="chromium", headless=True, args=[f"--disable-extensions-except={d}", f"--load-extension={d}"])
    b.expose_function("lemezre", lemez)
    def ut(r):
        u = r.request.url.split("?")[0].replace("https://csikoscsapat.hu/", "")
        if u == "kgfb.html": return r.fulfill(body=LAP, content_type="text/html")
        f = GY / u; test = f.read_bytes() if f.is_file() and u.startswith(("bovitmeny/", "kgfb-frissito")) else None
        if test is None: return r.fulfill(status=404, body="")
        if rontott["be"] and u.endswith("kitolto.js"): test += b"//x"
        r.fulfill(body=test, content_type="application/javascript" if u.endswith(".js") else "application/octet-stream")
    b.route("https://csikoscsapat.hu/**", ut)
    s = b.new_page(); s.goto("https://csikoscsapat.hu/kgfb.html"); s.wait_for_timeout(1200); s.evaluate("ping()"); s.wait_for_function("itt"); ok(s.evaluate("itt") == "1.0.0", "a régi bővítmény fut", s.evaluate("itt"))
    ok(s.evaluate("fr(false)")["mi"] == "nincsmappa", "mappa nélkül nem csinál semmit")
    valaszt = "async r => { window.showDirectoryPicker = () => mappa(r); try { await KGFB_FRISS.valaszt(); return 'jo' } catch (e) { return e.kod } }"
    ok(s.evaluate(valaszt, True) == "masmappa", "idegen mappát nem fogad el"); ok(s.evaluate(valaszt, False) == "jo", "a bővítmény mappáját elfogadja")
    rontott["be"] = True; e = s.evaluate("fr(true)"); x = s.evaluate("tart()"); ok(e.get("kod") == "elter" and sorted(x) == ["manifest.json", "sajat.txt"] and not irt, "sérült letöltésnél semmit nem ír", str((e, sorted(x)))); rontott["be"] = False
    s.evaluate("KGFB_FRISS.foglalt(() => true)"); ok(s.evaluate("fr(true)")["mi"] == "foglalt" and not irt, "beírt adat mellett vár"); s.evaluate("KGFB_FRISS.foglalt(() => false)")
    s2 = b.new_page(); s2.goto("https://csikoscsapat.hu/kgfb.html"); s2.evaluate("KGFB_FRISS.foglalt(() => true)"); ok(s.evaluate("fr(true)")["mi"] == "foglalt" and not irt, "másik lapon lévő adat mellett is vár"); s2.close()
    sw = b.service_workers[0]; sw.evaluate("chrome.storage.session.set({munka:{lap:1,oldal:2,lejar:Date.now()+60000,fokozat:1}})"); e = s.evaluate("fr(true)"); s.wait_for_timeout(800); ok(e["mi"] == "foglalt" and sw.evaluate("chrome.runtime.getManifest().version") == "1.0.0", "futó kitöltés közben nem indul újra", str(e)); sw.evaluate("chrome.storage.session.clear()")
    ok(s.evaluate("fr(false)")["mi"] == "nemsikerult", "magától egy verziót csak egyszer próbál"); s.evaluate("sessionStorage.clear()")
    e = s.evaluate("fr(false)"); ok(e["mi"] == "kesz", "kattintás nélkül frissít", str(e))
    x = s.evaluate("tart()"); l = {f["nev"]: f["sha"] for f in json.loads((GY / "bovitmeny/kgfb-verzio.json").read_text())["fajlok"]}; ok(all(x.get(k) == v for k, v in l.items()), "minden fájl betűre az új"); ok("sajat.txt" in x, "más fájlhoz nem nyúl")
    s.wait_for_timeout(2500); s.reload(); s.wait_for_timeout(1500); s.evaluate("ping()"); s.wait_for_function("itt", timeout=8000); ok(s.evaluate("itt") == UJ, "az új bővítmény fut", str(s.evaluate("itt"))); ok(s.evaluate("fr(false)")["mi"] == "friss", "utána naprakész")
    ok(s.evaluate("fr(true, '99.0')")["mi"] == "friss", "régebbire soha nem cserél"); b.close(); shutil.rmtree(t, ignore_errors=True)
print(jo, "rendben,", rossz, "hiba"); raise SystemExit(1 if rossz else 0)
