// Interface em inglês: traduz os textos da tela (não toca no texto bíblico).
// Idioma: localStorage "pgUi" ("pt" ou "en"); padrão = idioma do aparelho.
(function () {
  let ui = null;
  try { ui = localStorage.getItem("pgUi"); } catch (e) {}
  if (!ui) ui = /^pt/i.test(navigator.language || "") ? "pt" : "en";
  window.UI_EN = ui === "en";
  window.setUiLang = function (l) { try { localStorage.setItem("pgUi", l); } catch (e) {} location.reload(); };
  if (!window.UI_EN) return;
  document.documentElement.lang = "en";

  // Frases inteiras e pedaços (os mais longos primeiro na substituição)
  const D = {
    // abas e títulos
    "Estudo": "Study", "Capítulos": "Chapters", "Playlists": "Playlists", "Ajustes": "Settings", "Polyglot": "Polyglot",
    "Bem-vindo": "Welcome", "Escolher capítulo": "Choose a chapter", "Trocar": "Change",
    // línguas
    "Grego": "Greek", "Hebraico": "Hebrew", "Hebr.": "Hebr.", "Latim": "Latin", "Alemão": "German", "Alem.": "Germ.", "Francês": "French", "Franc.": "French",
    "Espanhol": "Spanish", "Esp.": "Span.", "Inglês": "English", "Ingl.": "Engl.",
    // estudo
    "Capítulo": "Chapter", "Versículo": "Verse", "Trecho": "Passage", "Carro": "Car", "+ Playlist": "+ Playlist",
    "↺ início do versículo": "↺ start of verse", "início do versículo": "start of verse", "trecho": "passage",
    "sem áudio neste idioma": "no audio in this language", "⚠️ sem áudio neste idioma": "⚠️ no audio in this language",
    "🔊 áudio por versículo": "🔊 verse-by-verse audio", "🔊 áudio por capítulo": "🔊 chapter audio",
    "Sem foto para": "No photo for", "🖼 Sem foto para": "🖼 No photo for", "Importe as fotos em Ajustes → Fotos dos capítulos": "Import the photos in Settings → Chapter photos",
    "Escolha um versículo acima": "Choose a verse above", "toca o capítulo a partir dele": "plays the chapter from it", "repete o versículo": "repeats the verse",
    "toque no primeiro e no último": "tap the first and the last", "Toque num versículo para começar": "Tap a verse to start",
    "Toque num versículo para repeti-lo.": "Tap a verse to repeat it.", "Toque no primeiro versículo.": "Tap the first verse.",
    "Toque no primeiro e depois no último versículo do trecho": "Tap the first and then the last verse of the passage",
    "Agora toque no último versículo": "Now tap the last verse", "agora toque no último versículo": "now tap the last verse",
    "Toque em ▶︎ para tocar": "Tap ▶︎ to play", "Pronto": "Ready", "Tocando": "Playing", "Pausado": "Paused",
    "versículo": "verse", "versículos": "verses", "capítulo": "chapter", "capítulos": "chapters",
    "Carregando texto…": "Loading text…", "Sem texto para este livro em": "No text for this book in", "Importe a LXX em Ajustes": "Import the LXX in Settings",
    "Texto do capítulo não encontrado": "Chapter text not found", "Áudio não encontrado no aparelho": "Audio not found on this device",
    "Sem áudio para": "No audio for", "pulando": "skipping", "em": "in",
    "Capítulo em": "Chapter in", "partes: sem acompanhamento por versículo": "parts: no verse tracking",
    "⏱ Marcar início do v.": "⏱ Mark start of v.", "Desfazer a última marca": "Undo the last mark", "Recalcular o resto do capítulo com as suas marcas": "Recalculate the rest of the chapter from your marks",
    "Nada para desfazer": "Nothing to undo", "Marca do v.": "Mark for v.", "marcado em": "marked at",
    "Recalculando o resto do capítulo a partir das suas": "Recalculating the rest of the chapter from your",
    "Fim da playlist.": "End of playlist.", "Fim da playlist": "End of playlist", "Fim da lista": "End of list",
    "item ▶︎": "item ▶︎", "◀︎ item": "◀︎ item", "de": "of", "discutível": "disputed", "veja também": "see also", "📖 Abrir no Logos": "📖 Open in Logos",
    "Tirado dos melhores versos": "Removed from best verses", "⭐ Guardado nos melhores versos": "⭐ Saved to best verses",
    "⭐ Meus melhores versos": "⭐ My best verses", "★ Meus melhores versos": "★ My best verses",
    "Muitos itens seguidos sem áudio. Importe os áudios deste idioma": "Many items in a row without audio. Import the audio for this language",
    "Bem-vindo": "Welcome", "Escolha um capítulo na aba": "Choose a chapter in the", "ou uma playlist. Para ouvir, importe os áudios do seu iCloud (aba Capítulos → Importar). Os textos já estão aqui": "tab, or a playlist. To listen, import the audio from your iCloud (Chapters tab → Import). The texts are already here",
    "Não consegui carregar o texto (sem internet?": "Could not load the text (no internet?",
    // capítulos
    "Ordem bíblica": "Biblical order", "Por dificuldade": "By difficulty", "Todos os livros": "All books",
    "Buscar: Jo 3, Gn 1:26, Salmos...": "Search: John 3, Gen 1:26, Psalms...", "📁 Importar pasta": "📁 Import folder", "Importar pasta": "Import folder",
    "🎵 Arquivos ou .zip": "🎵 Files or .zip", "Arquivos ou .zip": "Files or .zip",
    "áudios em": "audio files in", "Os áudios ficam guardados no iPhone": "Audio files are stored on the iPhone",
    "Abrindo zip": "Opening zip", "Importando": "Importing", "Importando áudios…": "Importing audio…", "Deixe a tela aberta.": "Keep the screen on.",
    "Importados": "Imported", "já existiam": "already there", "falhas": "failed", "sem referência": "without reference",
    "Nenhum arquivo de áudio encontrado": "No audio files found", "Lendo os títulos gravados nos MP3…": "Reading the titles stored in the MP3s…",
    "reconhecidos pelo título do MP3": "recognized by MP3 title", "título no MP3": "MP3 title", "sem pasta": "no folder",
    "arquivos sem referência de": "files without a reference in", "🏷 Ler títulos dos MP3": "🏷 Read MP3 titles", "Corrigir pasta": "Fix folder", "Apagar": "Delete",
    "Não entendi. Ex.: 1Pe 2": "I didn't understand. E.g. 1Pet 2", "Não entendi a referência": "I didn't understand the reference",
    "⚠️ Parei: o armazenamento não respondeu": "⚠️ Stopped: storage did not respond",
    "Feche e abra o app e escolha os mesmos zips de novo: os que já entraram são pulados": "Close and reopen the app and choose the same zips again: the ones already in are skipped",
    "Já salvei": "Already saved", "áudios de": "audio files of",
    // playlists
    "📥 Importar": "📥 Import", "♻️ Recuperar": "♻️ Recover", "🔀 Aleatório": "🔀 Shuffle", "Aleatório": "Shuffle", "ligado": "on", "desligado": "off",
    "🔀 Aleatório ligado": "🔀 Shuffle on", "Ordem normal": "Normal order", "Nome da playlist": "Playlist name", "Repetir playlist": "Repeat playlist",
    "itens": "items", "Vazia. Adicione pelo Estudo ou pelos Capítulos": "Empty. Add from Study or Chapters", "Apagar todas": "Delete all",
    "não é um arquivo de playlists": "is not a playlist file", "o .zip não tem arquivo .json": "the .zip has no .json file",
    "novas": "new", "atualizadas": "updated", "Salvando…": "Saving…", "playlists salvas": "playlists saved", "Lendo": "Reading",
    "⚠️ As playlists abriram, mas não consegui salvar no iPhone": "⚠️ The playlists opened, but I couldn't save them on the iPhone",
    "Recuperei": "Recovered", "Não achei cópia salva neste aparelho. Importe o arquivo de novo (📥 Importar": "No saved copy on this device. Import the file again (📥 Import",
    "Não consegui importar": "Could not import", "playlists de": "playlists from",
    // ajustes
    "Leitura": "Reading", "Tamanho do texto": "Text size", "Mostrar tradução em inglês (NIV, se importada": "Show English translation (NIV, if imported",
    "Avançar sozinho (próximo capítulo / versículo": "Auto-advance (next chapter / verse", "Mostrar o texto no modo carro": "Show the text in car mode",
    "Cores: cada palavra do hebraico/grego e a sua tradução em inglês na mesma cor": "Colors: each Hebrew/Greek word and its English translation in the same color",
    "Mostrar as outras línguas (latim, alemão, francês, espanhol, inglês: áudio só por capítulo, versos podem sair fora do tempo": "Show the other languages (Latin, German, French, Spanish, English: chapter audio only, verses may be off time",
    "Textos": "Texts", "AT": "OT", "NT": "NT", "NIV e LXX não ficam no site (direitos autorais). Importe os arquivos": "NIV and LXX are not on the site (copyright). Import the files",
    "uma vez; eles ficam só neste iPhone": "once; they stay only on this iPhone", "📄 Importar texto (JSON ou TXT": "📄 Import text (JSON or TXT",
    "Áudios no iPhone": "Audio on this iPhone", "arquivos": "files", "Sincronizar": "Sync", "Parar": "Stop",
    "“Sincronizar” calcula de uma vez onde começa cada versículo nos áudios por capítulo (LXX, alemão, francês…). Pode demorar; dá para parar e continuar depois": "“Sync” works out at once where each verse starts in chapter audio (LXX, German, French…). It may take a while; you can stop and continue later",
    "Espaço usado": "Space used", "GB disponíveis para o app": "GB available to the app",
    "Armazenamento": "Storage", "Verificando…": "Checking…", "Aberto pelo": "Opened from", "ícone da Tela de Início ✅": "Home Screen icon ✅",
    "Safari ⚠️ (dados separados dos do ícone)": "Safari ⚠️ (data separate from the icon's)", "Endereço": "Address", "Usado": "Used",
    "Protegido contra limpeza": "Protected from cleanup", "sim ✅": "yes ✅", "não ⚠️": "no ⚠️", "Áudios": "Audio", "nenhum": "none",
    "🩺 Testar armazenamento": "🩺 Test storage", "Testando…": "Testing…", "Gravar/ler pequeno: OK": "Small write/read: OK", "gravar 2 MB: OK": "write 2 MB: OK",
    "❌ Falhou depois de": "❌ Failed after", "Testando um banco novo…": "Testing a new database…",
    "✅ Um banco novo funciona: o problema é só o banco antigo": "✅ A new database works: the problem is only the old database",
    "Começar com armazenamento novo": "Start with new storage",
    "Os áudios e playlists do banco antigo não aparecem mais (hoje já não aparecem). Depois reimporte os zips e as playlists": "The old database's audio and playlists will no longer appear (they already don't). Then re-import the zips and playlists",
    "❌ Nem um banco novo responde: o armazenamento do Safari está travado. Reinicie o iPhone. Se continuar, apague o ícone do app da Tela de Início e adicione de novo pelo Safari": "❌ Not even a new database responds: Safari storage is stuck. Restart the iPhone. If it continues, remove the app icon from the Home Screen and add it again from Safari",
    "Bible Brain (áudio com tempo de cada versículo": "Bible Brain (audio with each verse's timing",
    "Grátis, da Faith Comes By Hearing. Peça a chave em 4.dbt.io/api_key/request e cole aqui (ela fica só no seu iPhone": "Free, from Faith Comes By Hearing. Request a key at 4.dbt.io/api_key/request and paste it here (it stays only on your iPhone",
    "Chave (API key)": "Key (API key)", "🔎 Ver o que existe nas minhas línguas": "🔎 See what exists in my languages", "Procurando…": "Searching…",
    "⏱ = tem o tempo exato de início de cada versículo": "⏱ = has the exact start time of each verse", "sem tempos": "no timing", "nada em áudio": "no audio", "Baixar": "Download", "dramatizado": "dramatized",
    "capítulos baixados com o tempo de cada versículo": "chapters downloaded with each verse's timing", "falta a chave do Bible Brain": "the Bible Brain key is missing",
    "Não consegui a lista de livros deste áudio": "Couldn't get the book list for this audio",
    "Fotos dos capítulos": "Chapter photos", "fotos no app": "photos in the app", "🖼 Fotos ou .zip": "🖼 Photos or .zip", "📁 Pasta inteira": "📁 Whole folder",
    "Uma foto por capítulo (memorização). Nomes como \"Gênesis 1.jpg\", \"Gn 01.jpg\", \"1 Samuel/3.jpg\" ou número corrido \"0001.jpg\"–\"1189.jpg\". Pode escolher várias fotos ou um .zip": "One photo per chapter (memorization). Names like \"Genesis 1.jpg\", \"Gn 01.jpg\", \"1 Samuel/3.jpg\" or running number \"0001.jpg\"–\"1189.jpg\". You can choose several photos or a .zip",
    "fotos importadas": "photos imported", "sem capítulo reconhecido (ex": "without a recognized chapter (e.g", "Nenhuma foto encontrada.": "No photos found.", "imagem ilegível": "unreadable image", "Importando fotos…": "Importing photos…",
    "Backup": "Backup", "Playlists, marcações e ajustes (sem os áudios": "Playlists, marks and settings (without the audio", "Exportar": "Export", "Restaurar": "Restore",
    "Arquivo de backup inválido": "Invalid backup file", "Idioma da interface": "Interface language",
    "Erro ao abrir o armazenamento": "Error opening storage", "Feche o app pelo seletor de apps e abra de novo": "Close the app from the app switcher and open it again",
    "⚠️ O armazenamento do iPhone não está gravando": "⚠️ The iPhone storage is not saving", "o armazenamento do iPhone não respondeu": "the iPhone storage did not respond",
    "armazenamento indisponível nesta abertura": "storage unavailable this session",
    "Todos os capítulos já estão sincronizados": "All chapters are already synced", "Sincronizando este capítulo…": "Syncing this chapter…", "Não foi possível sincronizar": "Could not sync",
    "Sem texto deste idioma para sincronizar": "No text in this language to sync", "Idioma não reconhecido": "Language not recognized", "Idioma do texto?": "Language of the text?",
    "Nenhum versículo reconhecido no arquivo": "No verse recognized in the file", "Apagar este texto do iPhone?": "Delete this text from the iPhone?",
    "Westminster Leningrad (com vogais": "Westminster Leningrad (with vowels", "NT hebraico (sem vogais": "Hebrew NT (without vowels", "Palabra de Dios para Todos": "Palabra de Dios para Todos",
    // modo carro e mini
    "▶︎ Capítulo inteiro": "▶︎ Whole chapter", "Trecho começa no v": "Passage starts at v", "Início: v": "Start: v", "agora no v": "now at v",
    // grupos e nomes de playlists
    "★ Um verso de cada capítulo": "★ One verse from each chapter", "Um verso de cada capítulo · por livro": "One verse from each chapter · by book",
    "Bíblia inteira: 1.189 versos (AT hebraico · NT grego)": "Whole Bible: 1,189 verses (OT Hebrew · NT Greek)",
    "28 Crenças Fundamentais (AT hebraico · NT grego)": "28 Fundamental Beliefs (OT Hebrew · NT Greek)",
    "★ 365 promessas bíblicas": "★ 365 Bible promises", "365 promessas (uma por dia · AT hebraico · NT grego)": "365 promises (one a day · OT Hebrew · NT Greek)",
    "★ Lição da Escola Sabatina": "★ Sabbath School Lesson", "Lição 12 · Revelações proféticas do tempo do fim (12–18 dez 2026)": "Lesson 12 · End-time Prophetic Revelations (Dec 12–18, 2026)",
    "Gramática grega · Verbos": "Greek grammar · Verbs", "Gramática grega · Verbos (específicas)": "Greek grammar · Verbs (specific)", "Gramática grega · Particípios": "Greek grammar · Participles",
    "Gramática hebraica · Binyanim (tabela)": "Hebrew grammar · Binyanim (table)", "Gramática hebraica · Binyanim por conjugação": "Hebrew grammar · Binyanim by conjugation",
    "3 versículos por forma da tabela": "3 verses per form in the table", "3 versículos por pessoa": "3 verses per person",
    "★ Wallace · Revisão rápida": "★ Wallace · Quick review", "★ BHRG · Revisão rápida": "★ BHRG · Quick review",
    "Revisão rápida: 1 exemplo de cada categoria (sintaxe hebraica)": "Quick review: 1 example of each category (Hebrew syntax)",
    "Revisão rápida": "Quick review",
    // tempos, vozes, modos
    "Presente": "Present", "Imperfeito": "Imperfect", "Futuro": "Future", "Aoristo": "Aorist", "Perfeito": "Perfect", "Mais-que-perfeito": "Pluperfect",
    "voz ativa": "active voice", "voz média": "middle voice", "voz passiva": "passive voice", "indicativo": "indicative", "subjuntivo": "subjunctive", "imperativo": "imperative", "optativo": "optative",
    "ativa": "active", "média": "middle", "passiva": "passive", "pres.": "pres.", "impf.": "impf.", "fut.": "fut.", "aor.": "aor.", "perf.": "perf.", "mqp.": "plpf.",
    "1ª pessoa do singular": "1st person singular", "2ª pessoa do singular": "2nd person singular", "3ª pessoa do singular": "3rd person singular",
    "1ª pessoa do plural": "1st person plural", "2ª pessoa do plural": "2nd person plural", "3ª pessoa do plural": "3rd person plural",
    "versículo citado no Stelio Rega": "verse cited in Stelio Rega", "versículo citado no Kelley": "verse cited in Kelley", "verbo forte": "strong verb",
    "Imperativo": "Imperative", "Infinitivo absoluto": "Infinitive absolute", "Infinitivo construto": "Infinitive construct", "Particípio passivo": "Passive participle", "Particípio": "Participle",
    "1ª sing.": "1st sing.", "2ª masc. sing.": "2nd masc. sing.", "2ª fem. sing.": "2nd fem. sing.", "3ª masc. sing.": "3rd masc. sing.", "3ª fem. sing.": "3rd fem. sing.",
    "1ª pl.": "1st pl.", "2ª masc. pl.": "2nd masc. pl.", "2ª fem. pl.": "2nd fem. pl.", "3ª pl.": "3rd pl.", "3ª masc. pl.": "3rd masc. pl.", "3ª fem. pl.": "3rd fem. pl.",
    "masc. sing.": "masc. sing.", "fem. sing.": "fem. sing.", "masc. pl.": "masc. pl.", "fem. pl.": "fem. pl.",
    "no hebraico": "in Hebrew", "capítulo inteiro": "whole chapter",
    // lição
    "Verso áureo": "Memory text", "Sábado · Leituras da semana": "Sabbath · Readings for the week", "Domingo · A promessa de Joel": "Sunday · The Promise of Joel",
    "Segunda · Pentecostes": "Monday · Pentecost", "Terça · Dons do Espírito": "Tuesday · Gifts of the Spirit", "Quarta · O remanescente do tempo do fim": "Wednesday · The End-time Remnant",
    "Quinta · Manifestações modernas": "Thursday · Modern Manifestations", "Sexta · Tudo sobre missão": "Friday · All About Mission",
    "Promessa": "Promise",
    // crenças
    "Escrituras Sagradas": "The Holy Scriptures", "Trindade": "The Trinity", "Deus Pai": "The Father", "Deus Filho": "The Son", "Deus Espírito Santo": "The Holy Spirit",
    "Criação": "Creation", "Natureza da humanidade": "The Nature of Humanity", "O grande conflito": "The Great Controversy", "Vida, morte e ressurreição de Cristo": "The Life, Death, and Resurrection of Christ",
    "A experiência da salvação": "The Experience of Salvation", "Crescimento em Cristo": "Growing in Christ", "A igreja": "The Church", "O remanescente e sua missão": "The Remnant and Its Mission",
    "Unidade no corpo de Cristo": "Unity in the Body of Christ", "Batismo": "Baptism", "Ceia do Senhor": "The Lord's Supper", "Dons e ministérios espirituais": "Spiritual Gifts and Ministries",
    "O dom de profecia": "The Gift of Prophecy", "A lei de Deus": "The Law of God", "O sábado": "The Sabbath", "Mordomia": "Stewardship", "Comportamento cristão": "Christian Behavior",
    "Casamento e família": "Marriage and the Family", "Ministério de Cristo no santuário celestial": "Christ's Ministry in the Heavenly Sanctuary", "Segunda vinda de Cristo": "The Second Coming of Christ",
    "Morte e ressurreição": "Death and Resurrection", "O milênio e o fim do pecado": "The Millennium and the End of Sin", "A nova terra": "The New Earth",

    // fontes e grupos
    "28 Crenças Fundamentais": "28 Fundamental Beliefs", "365 promessas": "365 promises", "Gramática grega (MorphGNT)": "Greek grammar (MorphGNT)", "Gramática hebraica (OSHB)": "Hebrew grammar (OSHB)",
    "Lição da Escola Sabatina": "Sabbath School Lesson", "Versículos-sermão": "Sermon verses", "Favoritos": "Favorites",
    "Gramática grega · Verbos (por tempo)": "Greek grammar · Verbs (by tense)", "Gramática grega · Particípios (tabela do Cortez)": "Greek grammar · Participles (Cortez chart)",
    "(por tempo)": "(by tense)", "(tabela do Cortez)": "(Cortez chart)", "(específicas)": "(specific)", "por conjugação": "by conjugation",
    "versículos por pessoa (ativa, média, passiva)": "verses per person (active, middle, passive)", "versículos por forma da tabela": "verses per form in the table",
    "Bíblia inteira": "Whole Bible", "versos (AT hebraico · NT grego)": "verses (OT Hebrew · NT Greek)", "(AT hebraico · NT grego)": "(OT Hebrew · NT Greek)",
    "promessas (uma por dia · AT hebraico · NT grego)": "promises (one a day · OT Hebrew · NT Greek)", "promessas bíblicas": "Bible promises",
    "Revelações proféticas do tempo do fim": "End-time Prophetic Revelations", "Lição": "Lesson", "dez": "Dec",
    "Gramática grega · Particípios por gênero": "Greek grammar · Participles by gender",
    "Masculino": "Masculine", "Feminino": "Feminine", "Neutro": "Neuter",
    "Particípio presente de": "Present participle of",
    "Particípio Aoristo ativo": "Aorist active participle", "Particípio Aoristo médio": "Aorist middle participle", "Particípio Aoristo passivo": "Aorist passive participle",
    "Particípio Perfeito ativo": "Perfect active participle", "Particípio Perfeito médio/passivo": "Perfect middle/passive participle",
    "Particípio Presente ativo": "Present active participle", "Particípio Presente médio/passivo": "Present middle/passive participle",
    "Particípio Particípio presente de": "Present participle of", "depois de desatar a si mesmo": "after loosing oneself", "depois de ser desatado": "after being loosed",
    "depois de desatar": "after loosing", "tendo sido desatado": "having been loosed", "tendo desatado": "having loosed", "enquanto é desatado": "while being loosed", "enquanto desata": "while loosing", "sendo": "being",
    "acus.": "acc.", "neutro": "neut.", "sg.": "sg.", "imperf.": "impf.", "mais-que-perf.": "plpf.", "subj.": "subj.", "imper.": "impv.", "opt.": "opt.",
    // Wallace e BHRG (grupos importados)
    "Acusativo": "Accusative", "Adjetivo": "Adjective", "Artigo": "Article", "Conjunções": "Conjunctions", "Dativo": "Dative", "Genitivo": "Genitive", "Infinitivo": "Infinitive",
    "Modos": "Moods", "Nominativo": "Nominative", "Orações condicionais": "Conditional sentences", "Orações volitivas": "Volitional clauses", "Orações": "Clauses",
    "Perfeito e mais-que-perfeito": "Perfect and pluperfect", "Pessoa e número": "Person and number", "Preposições": "Prepositions", "Pronomes": "Pronouns", "Vocativo": "Vocative", "Voz": "Voice",
    "Binyanim (formação dos troncos)": "Binyanim (stem formation)", "Sufixos pronominais nos verbos": "Pronominal suffixes on verbs", "Verbos fracos": "Weak verbs",
    "Verbos finitos: sintaxe e semântica": "Finite verbs: syntax and semantics", "Infinitivos e particípio": "Infinitives and participle", "Cadeias verbais (wayyiqtol, weqatal)": "Verb chains (wayyiqtol, weqatal)",
    "Gênero e número dos substantivos": "Gender and number of nouns", "Declinação do substantivo": "Noun inflection", "Outras modificações do substantivo": "Other noun modifications",
    "Aposição": "Apposition", "Adjetivos": "Adjectives", "Coordenação de substantivos": "Coordination of nouns", "Substantivo após preposição": "Noun after preposition",
    "Substantivo como complemento/adjunto do verbo": "Noun as verb complement/adjunct", "Sujeito, predicado e vocativo": "Subject, predicate and vocative", "Numerais": "Numerals",
    "Conjunções, advérbios e marcadores": "Conjunctions, adverbs and markers", "Negativas": "Negatives", "Interrogativas": "Interrogatives",
    "Predicadores de existência (yesh, ein)": "Predicators of existence (yesh, ein)", "Interjeições": "Interjections", "Juramentos": "Oaths",
    "Ordem das palavras: sintaxe": "Word order: syntax", "Ordem das palavras: funções": "Word order: functions", "Deslocamento à esquerda": "Left dislocation",

    // botões e avisos diversos
    "+ Nova playlist": "+ New playlist", "+ Nova": "+ New", "Adicionar": "Add", "Corrigir": "Fix", "Fechar": "Close", "Renomear": "Rename", "Cap. ←": "Ch. ←", "Cap. →": "Ch. →",
    "pausa": "pause", "Buscar": "Search", "Buscar:": "Search:", "Adicionado a": "Added to", "Criada": "Created", "Minhas playlists": "My playlists", "Meus melhores versos": "My best verses",
    "Backup restaurado.": "Backup restored.", "Pronto. Reabrindo…": "Done. Reopening…", "Pronto.": "Done.", "Pronto": "Ready", "Tocando": "Playing",
    "Capítulo anterior": "Previous chapter", "Próximo capítulo": "Next chapter", "Versículo anterior": "Previous verse", "Próximo versículo": "Next verse",
    "Sincronizado.": "Synced.", "Sincronizando…": "Syncing…", "Sincronizados": "Synced", "Texto importado": "Text imported", "Novo nome": "New name",
    "vez": "time", "Toque no final.": "Tap the end.", "desfeita": "undone", "Testando…": "Testing…", "Velocidade": "Speed",
    "Septuaginta (Rahlfs)": "Septuagint (Rahlfs)", "Foto de": "Photo of", "Apagar as": "Delete the",
    "Português": "Português",
    "e": "and",
    "✅ Lido": "✅ Read", "◻︎ Marcar lido": "◻︎ Mark read", "capítulos lidos": "chapters read", "Não consegui salvar a marca de lido.": "Could not save the read mark.",
    "Cores palavra ↔ tradução": "Word ↔ translation colors", "só as 3 mais raras do verso": "only the 3 rarest in the verse", "todas as palavras": "all words", "nenhuma": "none",
    "Cancelar": "Cancel", "Salvar": "Save", "Pincel:": "Brush:", "fino": "thin", "médio": "medium", "grosso": "thick", "Restaurar original": "Restore original",
    "Sair sem salvar a pintura?": "Leave without saving the painting?", "Foto salva com a pintura.": "Photo saved with the painting.",
    "Voltar à foto original, sem nenhuma pintura?": "Go back to the original photo, without any painting?", "Foto original restaurada.": "Original photo restored.", "pintadas no app foram mantidas": "painted in the app were kept",
    "Ouvir": "Listen to", "sem áudio deste capítulo em": "no audio for this chapter in", "sem texto": "no text",
    "Para ver a NVI em português embaixo, importe o arquivo": "To see the Portuguese NVI below, import the file", "em Ajustes → Textos.": "in Settings → Texts.",
    "Tipo": "Type", "arquivos do app ✅": "app files ✅", "banco do Safari (antigo)": "Safari database (old)",
    "Armazenamento novo: trouxe": "New storage: brought", "textos e": "texts and", "fotos do antigo. Reabrindo…": "photos from the old one. Reopening…",
    "Copiando dados antigos…": "Copying old data…", "Copiando fotos…": "Copying photos…",
    "Um armazenamento novo funciona: o problema é só o atual": "A new storage works: the problem is only the current one",
    "Nem um armazenamento novo responde: o armazenamento do iPhone está travado.": "Not even a new storage responds: the iPhone storage is stuck.",
    "Testando um armazenamento novo…": "Testing a new storage…",
    "os arquivos do app não responderam em": "the app files did not respond in",
  };
  const book = (typeof BOOK_ROWS !== "undefined" ? BOOK_ROWS : []);
  for (const [, pt, en] of book) if (pt && en && pt !== en) D[pt] = en;
  // abreviações portuguesas em referências (Jo 3:16 → John 3:16)
  const ABPT = {}; if (typeof ABBR !== "undefined" && typeof ABBR_EN !== "undefined") for (const c in ABBR) if (ABBR_EN[c] && ABBR[c] !== ABBR_EN[c]) ABPT[ABBR[c]] = ABBR_EN[c];
  const abRe = new RegExp("(^|[\\s(—·,;])(" + Object.keys(ABPT).sort((a, b) => b.length - a.length).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?= \\d)", "gu");
  const BOOKNAMES = new Set(book.map(r => r[1]));
  const keys = Object.keys(D).filter(k => k.length >= 4 || /\s/.test(k) || BOOKNAMES.has(k) || /\.$/.test(k)).sort((a, b) => b.length - a.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const partRe = new RegExp("(^|[^\\p{L}])(" + keys.map(esc).join("|") + ")(?![\\p{L}])", "gu");
  let T = {}; // temas dos versículos-sermão (pt → en)
  fetch("texts/themes_en.json").then(r => r.json()).then(d => { T = d; walk(document.body); }).catch(() => {});
  const tr = s => {
    if (!s || !/[A-Za-zÀ-ÿ]/.test(s)) return s;
    const t = s.trim(); if (D[t] !== undefined) return s.replace(t, D[t]);
    if (T[t]) return s.replace(t, T[t]);
    const mt = t.match(/^(.+?) (\(.+\))$/); if (mt && T[mt[1]]) return s.replace(t, T[mt[1]] + " " + tr(mt[2]));
    let out = s.replace(partRe, (m, a, k) => a + D[k]);
    out = out.replace(/ em (\d+) s\b/g, " in $1 s").replace(/\b(\d+) de (\d+)\b/g, "$1 of $2").replace(/(^|\s)de (?=[\d.]+ ?GB)/g, "$1of ").replace(/\.json e /g, ".json and ").replace(/\b(versículos|verses) (\d+) a (\d+)/g, "verses $2 to $3").replace(/(^|\s)em (?=(Greek|Hebrew|Latin|German|French|Spanish|English)\b)/g, "$1in ");
    if (Object.keys(ABPT).length) out = out.replace(abRe, (m, a, k) => a + ABPT[k]);
    return out;
  };
  window.tUI = tr;
  const SKIP = el => el.closest && el.closest(".verses .v > :not(.n):not(.star), .nowtext, #nowText .w, .w, .vocab-original, .vocab-translation, .carRef .vt, textarea, script, style");
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (root.parentElement && !SKIP(root.parentElement)) { const n = tr(root.nodeValue); if (n !== root.nodeValue) root.nodeValue = n; } return; }
    if (root.nodeType !== 1 || SKIP(root)) return;
    for (const a of ["placeholder", "title", "aria-label"]) if (root.hasAttribute && root.hasAttribute(a)) { const v = root.getAttribute(a), n = tr(v); if (n !== v) root.setAttribute(a, n); }
    if (root.tagName === "OPTION") { const n = tr(root.textContent); if (n !== root.textContent) root.textContent = n; return; }
    for (const c of root.childNodes) walk(c);
  }
  window.translateUI = walk;
  const obs = new MutationObserver(ms => { obs.disconnect(); for (const m of ms) { if (m.type === "characterData") walk(m.target); else m.addedNodes.forEach(walk); } start(); });
  const start = () => obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  document.addEventListener("DOMContentLoaded", () => { walk(document.body); start(); });
  if (document.body) { walk(document.body); start(); }
  for (const f of ["confirm", "prompt", "alert"]) { const o = window[f].bind(window); window[f] = (m, d) => o(tr(String(m)), d); }
  document.title = "Polyglot Bible Studio";
})();
