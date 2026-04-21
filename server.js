const express = require("express");
const cors = require("cors");
const app = express();
const PORT = process.env.PORT || 3004;
const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || "nexus_verify_2025";
const WA_TOKEN = process.env.WHATSAPP_TOKEN || "";
const WA_PHONE_ID = process.env.WHATSAPP_PHONE_ID || "";
const URLS = {
  logistique: process.env.NEXUS_LOGISTIQUE_URL || "https://nexus-logistique.onrender.com",
  immobilier: process.env.NEXUS_IMMOBILIER_URL || "https://nexus-immobilier-1.onrender.com",
  distribution: process.env.NEXUS_DISTRIBUTION_URL || "https://nexus-distribution.onrender.com",
  wave: process.env.NEXUS_WAVE_URL || "https://nexus-wave.onrender.com"
};
app.use(cors());
app.use(express.json());
const sessions = {};
function getSession(tel) {
  if (!sessions[tel]) sessions[tel] = { module: "accueil", etape: null, data: {}, nb: 0 };
  sessions[tel].nb++;
  return sessions[tel];
}
function resetSession(tel) { sessions[tel] = { module: "accueil", etape: null, data: {}, nb: 0 }; }
const DISTANCES = { "dakar-thies":70,"dakar-kaolack":195,"dakar-touba":193,"dakar-saint-louis":260,"dakar-ziguinchor":520,"dakar-tambacounda":468,"thies-touba":130,"thies-kaolack":150,"kaolack-tambacounda":310,"dakar-bamako":1240 };
const TARIFS = { "1":{base:500,par_km:150,label:"Moto"},"2":{base:2000,par_km:300,label:"Camionnette"},"3":{base:5000,par_km:500,label:"Camion 5T"},"4":{base:8000,par_km:700,label:"Camion 10T"},"5":{base:15000,par_km:1000,label:"Semi-remorque"} };
function fcfa(n) { return (n||0).toLocaleString("fr-FR") + " FCFA"; }
function calculerDevis(dep, arr, veh) {
  const k1 = dep+"-"+arr, k2 = arr+"-"+dep;
  const dist = DISTANCES[k1]||DISTANCES[k2];
  const t = TARIFS[veh];
  if (!dist||!t) return null;
  const montant = Math.round(t.base + dist*t.par_km);
  return { dist, montant, comm: Math.round(montant*0.025), duree: Math.round(dist/60), label: t.label };
}
function menuPrincipal() { return "Bienvenue sur NEXUS!\n\nL infrastructure numerique du Senegal\n\n1 - Transport & Logistique\n2 - Immobilier\n3 - Distribution B2B\n4 - Paiement Wave\n5 - Poser une question\n\nTapez le numero de votre choix.\nTapez 0 pour revenir ici."; }
function menuLogistique() { return "NEXUS Logistique\n\n1 - Obtenir un devis transport\n2 - Creer une demande\n3 - Voir les transporteurs\n4 - Voir les entrepots\n\n0 - Menu principal"; }
function menuImmobilier() { return "NEXUS Immobilier\n\n1 - Chercher un bien\n2 - Publier une annonce\n3 - Payer mon loyer Wave\n\n0 - Menu principal"; }
function menuDistribution() { return "NEXUS Distribution\n\nCatalogue B2B:\n1 - Alimentaire\n2 - Textile\n3 - Materiaux BTP\n4 - Agriculture\n5 - Electronique\n6 - Points relais\n\n0 - Menu principal"; }
async function traiterMessage(tel, msg) {
  const s = getSession(tel);
  const m = msg.toLowerCase().trim();
  if (["0","menu","retour","start"].includes(m)) { resetSession(tel); return menuPrincipal(); }
  if (m === "aide" || m === "help") return "Commandes:\n0 ou menu = Menu principal\ndevis = Devis transport\npayer [ref] [montant] = Lien Wave\naide = Cette aide";
  if (m.startsWith("payer ")) {
    const parts = m.replace("payer ","").split(" ");
    if (parts.length >= 2) {
      const ref = parts[0], montant = parseInt(parts[1]);
      if (!isNaN(montant)) return "Lien de paiement Wave\n\nRef: "+ref+"\nMontant: "+fcfa(montant)+"\n\nhttps://nexus-wave.onrender.com/wave/pay/sim_"+ref+"_"+Date.now().toString(36)+"\n\nValable 60 minutes.";
    }
  }
  if (s.module === "accueil") {
    if (m === "1" || m.includes("transport") || m.includes("logistique")) { s.module="logistique"; s.etape="menu"; return menuLogistique(); }
    if (m === "2" || m.includes("immobilier") || m.includes("louer")) { s.module="immobilier"; s.etape="menu"; return menuImmobilier(); }
    if (m === "3" || m.includes("distribution") || m.includes("gros")) { s.module="distribution"; s.etape="menu"; return menuDistribution(); }
    if (m === "4" || m.includes("wave") || m.includes("paiement")) { return "Paiement Wave NEXUS\n\nEnvoyez:\npayer [reference] [montant]\n\nEx: payer NEXUS-L087 37000\n\n0 - Menu principal"; }
    if (m === "5" || m.includes("question")) { s.module="question"; return "Posez votre question sur:\n- Les prix de transport\n- L immobilier a Dakar\n- Les produits en gros\n- Les paiements Wave\n\nTapez votre question:"; }
    return menuPrincipal();
  }
  if (s.module === "logistique") {
    if (s.etape === "menu") {
      if (m === "1" || m.includes("devis")) { s.etape="dep"; return "Ville de depart?\n\nDakar, Thies, Touba, Kaolack, Saint-Louis, Ziguinchor, Tambacounda, Mbour"; }
      if (m === "2") return "Demande de transport:\n\nEnvoyez au format:\nTRANSPORT: [depart] | [arrivee] | [vehicule] | [poids] | [telephone]\n\nEx: TRANSPORT: Dakar | Thies | camion_5t | 500 | +221771234567\n\n0 - Menu";
      if (m === "3") return "3 transporteurs disponibles a Dakar\n\n- Moussa Diallo - Camion 5T\n  +221771234567\n- Ibrahima Sow - Semi\n  +221783456789\n- Amadou Ba - Moto\n  +221776667788\n\n0 - Menu";
      if (m === "4") return "Entrepots disponibles:\n\n- Dakar-Port 500m2\n  450 000 FCFA/mois\n  +221771111111\n- Thies Industriel 1200m2\n  750 000 FCFA/mois\n  +221782222222\n\n0 - Menu";
      return menuLogistique();
    }
    if (s.etape === "dep") {
      const villes = ["dakar","thies","touba","kaolack","saint-louis","ziguinchor","tambacounda","mbour","bamako"];
      const v = villes.find(x => m.normalize("NFD").replace(/[\u0300-\u036f]/g,"").includes(x));
      if (!v) return "Ville non reconnue. Essayez: Dakar, Thies, Touba...";
      s.data.dep = v; s.etape = "arr";
      return "Depart: "+v+"\n\nVille d arrivee?";
    }
    if (s.etape === "arr") {
      const villes = ["dakar","thies","touba","kaolack","saint-louis","ziguinchor","tambacounda","mbour","bamako"];
      const v = villes.find(x => m.normalize("NFD").replace(/[\u0300-\u036f]/g,"").includes(x));
      if (!v) return "Ville non reconnue.";
      s.data.arr = v; s.etape = "veh";
      return "Trajet: "+s.data.dep+" -> "+v+"\n\nType de vehicule?\n1 - Moto (50kg)\n2 - Camionnette (1T)\n3 - Camion 5T\n4 - Camion 10T\n5 - Semi (30T)";
    }
    if (s.etape === "veh") {
      if (!TARIFS[m]) return "Tapez 1, 2, 3, 4 ou 5:";
      const d = calculerDevis(s.data.dep, s.data.arr, m);
      if (!d) { resetSession(tel); return "Trajet non disponible.\nContactez: +221 77 000 0000\n\n0 - Menu"; }
      s.data.devis = d; s.etape = "confirm";
      return "DEVIS NEXUS\n\n"+s.data.dep+" -> "+s.data.arr+"\n"+d.label+"\nDistance: "+d.dist+"km\nDuree: "+d.duree+"h\n\nMontant: "+fcfa(d.montant)+"\nCommission (2.5%): "+fcfa(d.comm)+"\n\n1 - Confirmer\n2 - Refaire\n0 - Menu";
    }
    if (s.etape === "confirm") {
      if (["1","oui","ok"].includes(m)) {
        const ref = "NEXUS-L"+Date.now().toString().slice(-4);
        resetSession(tel);
        return "Demande creee!\n\nRef: "+ref+"\nMontant: "+fcfa(s.data.devis?.montant||0)+"\n\nTransporteurs notifies. Reponse sous 30min.\n\nPour payer via Wave:\npayer "+ref+" "+(s.data.devis?.montant||0)+"\n\n0 - Menu";
      }
      s.etape = "dep"; s.data = {};
      return "Ville de depart?";
    }
  }
  if (s.module === "immobilier") {
    if (s.etape === "menu") {
      if (m === "1" || m.includes("chercher")) { s.etape="ville"; return "Quelle ville?\n\nDakar, Thies, Touba, Kaolack, Mbour"; }
      if (m === "3" || m.includes("loyer")) return "Paiement loyer Wave:\n\nEnvoyez:\npayer BAIL-[numero] [montant]\n\nEx: payer BAIL-001 350000\n\n0 - Menu";
      return menuImmobilier();
    }
    if (s.etape === "ville") {
      s.etape = "resultats";
      return "Biens disponibles a "+msg+":\n\n1. Appt F3 Mermoz clim\n   350 000 FCFA/mois\n   +221771111111\n\n2. Studio Sacre-Coeur\n   120 000 FCFA/mois\n   +221769333333\n\n3. Chambre Medina\n   45 000 FCFA/mois\n   +221703444444\n\nTapez 1, 2 ou 3 pour une visite.\n0 - Menu";
    }
    if (s.etape === "resultats") {
      if (["1","2","3"].includes(m)) { resetSession(tel); return "Visite demandee!\n\nLe proprietaire vous contactera sous 24h.\n\n0 - Menu"; }
    }
  }
  if (s.module === "distribution") {
    const cats = { "1":"alimentaire","2":"textile","3":"batiment","4":"agriculture","5":"electronique" };
    if (s.etape === "menu") {
      if (m === "6" || m.includes("relais")) return "Points Relais NEXUS:\n\n- Epicerie Diarra - Medina\n  +221771010101 - 07h-22h\n- Boutique Coumba - Parcelles\n  +221783020202 - 08h-21h\n- Depot Ali - Thies\n  +221776050505 - 07h-20h\n\n0 - Menu";
      const cat = cats[m] || Object.keys(cats).find(k => m.includes(cats[k]));
      if (cat) {
        const prods = { "1":"- Riz parfume 25kg: 17 000 FCFA/sac\n- Mil 50kg: 22 000 FCFA/sac\n- Sucre 50kg: 28 000 FCFA/sac", "2":"- Basin riche 50m: 85 000 FCFA\n- Wax Holland 12y: 22 000 FCFA", "3":"- Ciment palette: 680 000 FCFA\n- Fer beton 10mm: 4 200 FCFA/barre", "4":"- Engrais NPK 50kg: 24 000 FCFA", "5":"- Smartphone carton x10: 890 000 FCFA" };
        return "Catalogue "+cats[cat]+":\n\n"+(prods[m]||prods[cat]||"")+"\n\nPour commander:\nCOMMANDE: [produit] | [quantite] | [telephone]\n\n0 - Menu";
      }
      return menuDistribution();
    }
  }
  if (s.module === "question") {
    const q = m;
    let rep = "Je suis Amina, assistante NEXUS.\n\n";
    if (q.includes("transport")||q.includes("camion")||q.includes("devis")) rep += "Transport Dakar-Thies (70km):\n- Camion 5T: environ 40 000 FCFA\n- Camionnette: environ 23 000 FCFA\n\nTapez 1 pour un devis precis.";
    else if (q.includes("loyer")||q.includes("appart")||q.includes("immo")) rep += "Loyers a Dakar:\n- Studio: 80-150 000 FCFA/mois\n- F3 Mermoz: 250-400 000 FCFA/mois\n- Villa Almadies: 800 000+ FCFA/mois\n\nTapez 2 pour voir les biens.";
    else if (q.includes("riz")||q.includes("mil")||q.includes("prix")) rep += "Prix en gros:\n- Riz 25kg: 17 000 FCFA\n- Mil 50kg: 22 000 FCFA\n- Sucre 50kg: 28 000 FCFA\n\nTapez 3 pour commander.";
    else if (q.includes("wave")||q.includes("paiement")) rep += "Paiements NEXUS:\n- Wave: lien instantane\n- Orange Money: disponible\n- Especes: via points relais\n\nTous les paiements sont securises.";
    else rep += "Posez une question sur le transport, l immobilier, les produits en gros ou les paiements Wave.\n\nJe suis la pour vous aider!";
    s.module = "accueil";
    return rep + "\n\n0 - Menu principal";
  }
  if (msg.toUpperCase().startsWith("TRANSPORT:")) {
    const parts = msg.replace(/^TRANSPORT:\s*/i,"").split("|").map(s=>s.trim());
    if (parts.length >= 4) {
      const ref = "NEXUS-L"+Date.now().toString().slice(-4);
      return "Demande creee!\n\nRef: "+ref+"\nTrajet: "+parts[0]+" -> "+parts[1]+"\nVehicule: "+parts[2]+"\nPoids: "+parts[3]+"kg\n\nTransporteurs notifies!\nReponse sous 30 minutes.\n\n0 - Menu";
    }
    return "Format: TRANSPORT: [depart] | [arrivee] | [vehicule] | [poids]\n\n0 - Menu";
  }
  return menuPrincipal();
}
async function envoyerMessage(to, texte) {
  if (!WA_TOKEN || !WA_PHONE_ID) { console.log("[SIM] -> "+to+": "+texte.substring(0,50)+"..."); return; }
  const fetch = require("node-fetch");
  await fetch("https://graph.facebook.com/v18.0/"+WA_PHONE_ID+"/messages", { method:"POST", headers:{"Authorization":"Bearer "+WA_TOKEN,"Content-Type":"application/json"}, body: JSON.stringify({ messaging_product:"whatsapp", to, type:"text", text:{body:texte} }) });
}
app.get("/webhook", (req, res) => {
  if (req.query["hub.mode"]==="subscribe" && req.query["hub.verify_token"]===VERIFY_TOKEN) return res.send(req.query["hub.challenge"]);
  res.status(403).send("Forbidden");
});
app.post("/webhook", async (req, res) => {
  res.status(200).send("OK");
  try {
    const msg = req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    if (!msg || msg.type !== "text") return;
    const from = msg.from, texte = msg.text.body;
    console.log("WhatsApp de "+from+": "+texte);
    const reponse = await traiterMessage(from, texte);
    await envoyerMessage(from, reponse);
  } catch(e) { console.error("Webhook erreur:", e.message); }
});
app.post("/simuler", async (req, res) => {
  const { telephone, message } = req.body;
  if (!telephone || !message) return res.status(400).json({ error: "telephone et message requis" });
  const reponse = await traiterMessage(telephone, message);
  res.json({ telephone, message, reponse });
});
app.get("/", (req, res) => res.json({ module:"NEXUS WhatsApp Bot", version:"1.0.0", status:"operational", modules:["logistique","immobilier","distribution","wave","amina"], by:"AfrikaStudio Dakar 2025" }));
app.get("/stats", (req, res) => res.json({ sessions: Object.keys(sessions).length, mode: WA_TOKEN ? "production" : "simulation" }));
app.listen(PORT, () => console.log("NEXUS WhatsApp Bot demarre sur port "+PORT));
module.exports = app;
