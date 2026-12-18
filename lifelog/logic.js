// LifeLog のロジック（DOMに触れない純粋関数）。
// ブラウザでは <script src="logic.js"> で読み込み、グローバル `LifeLogLogic` として使う。
// Node（npm test）では require() で読み込む。クラシックスクリプトのまま使うため UMD 形式にしている。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LifeLogLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ------------------------------------------------------------------
   * 記録の重複排除
   * ---------------------------------------------------------------- */

  // 配列から重複を取り除く（最初に出た順序を保つ）。
  function dedupeValues(values) {
    return Array.from(new Set(values));
  }

  // 保存時の選択内容を作る。チップで選んだ項目に、自由記入の項目を加える。
  // 自由記入がすでにチップで選ばれている場合は、二重に入れない。
  function mergeSelection(chipValues, free) {
    const vals = Array.isArray(chipValues) ? chipValues.slice() : [];
    const f = typeof free === 'string' ? free.trim() : '';
    if (f) vals.push(f);
    return dedupeValues(vals);
  }

  // 記録を開き直したときに、自由記入欄へ入れる初期値。
  // 項目リストにある名前はチップで表現されるので、自由記入欄には入れない。
  // （入れると、チップの選択を外しても保存時に自由記入から復活してしまう）
  function freePrefill(entry, items) {
    const free = entry && typeof entry.free === 'string' ? entry.free : '';
    if (!free) return '';
    return Array.isArray(items) && items.includes(free) ? '' : free;
  }

  // 過去の記録に入っている重複を取り除く。logs を直接書き換え、直した件数を返す。
  // 対象は v が配列の記録のみ（食事などの文字列の v には触れない）。
  function repairLogs(logs) {
    let fixed = 0;
    if (!logs || typeof logs !== 'object') return fixed;
    Object.keys(logs).forEach(date => {
      const day = logs[date];
      if (!day || typeof day !== 'object') return;
      Object.keys(day).forEach(catId => {
        const entry = day[catId];
        if (!entry || !Array.isArray(entry.v)) return;
        const unique = dedupeValues(entry.v);
        if (unique.length !== entry.v.length) {
          entry.v = unique;
          fixed++;
        }
      });
    });
    return fixed;
  }

  /* ------------------------------------------------------------------
   * 服の管理（グループ・種類・季節・着数・手放した）
   *
   * データの持ち方は「今の形に足すだけ」：
   *   cat.items  : 名前の配列（従来どおり。logs もこの名前で保存される）
   *   cat.groups : [{ id, name }]            ← 「分類を始める」を押したカテゴリのみ
   *   cat.types  : { [groupId]: [string] }   ← グループ内の「種類」（任意の小見出し）
   *   cat.meta   : { [名前]: { g, t, s, q, r } }
   *                g=グループID/null, t=種類/'', s=季節, q=着数(1以上), r=手放した
   * 旧バージョンは追加フィールドを読み飛ばすので、書き出し・取り込みもそのまま動く。
   * ---------------------------------------------------------------- */

  // index.html が期待する logic.js の版。logic.js の公開する関数・戻り値の形を変えたら上げる
  // （index.html の LOGIC_VERSION_EXPECTED を同じ値にし、test/api-v<版>.json を足す。test/logic.test.mjs が突き合わせる）。
  // 更新の直後に「新しい index.html ＋ 古い logic.js」になったとき、index.html が気づいて取り直すために使う。
  const VERSION = 6;

  const SEASONS = ['夏', '冬', '通年'];
  const DEFAULT_META = Object.freeze({ g: null, t: '', s: '通年', q: 1, r: false });
  const MAX_QTY = 99;

  // 「分類を始める」で入れる初期のグループと種類。
  const PRESET_GROUPS = [
    { id: 'tp', name: 'トップス' },
    { id: 'bt', name: 'ボトムス' },
    { id: 'ot', name: 'アウター' }
  ];
  const PRESET_TYPES = {
    tp: ['半袖T', '長袖T', 'シャツ', 'パーカー', 'ニット', 'スウェット・フリース'],
    bt: ['ジーンズ', 'パンツ'],
    ot: ['ジャケット', 'ブルゾン・ジャンパー', 'コート・ダウン']
  };

  // 名前・IDをキーにしてオブジェクトへ値を入れる。`__proto__` のような特殊な名前でも、
  // 継承元を書き換えず、必ず自分自身のプロパティとして保存する（通常の代入だと値が消える）。
  function setOwn(obj, key, value) {
    Object.defineProperty(obj, key, { value, writable: true, enumerable: true, configurable: true });
  }

  // グループIDに対応する種類の一覧（自分自身のプロパティだけを見る。無ければ空）。
  function typesOf(cat, groupId) {
    const t = cat && cat.types;
    return t && Object.prototype.hasOwnProperty.call(t, groupId) && Array.isArray(t[groupId]) ? t[groupId] : [];
  }

  function ok(extra) { return Object.assign({ ok: true }, extra); }
  function fail(error, extra) { return Object.assign({ ok: false, error }, extra); }

  // 全角・半角、大文字・小文字、前後の空白の違いを同じ名前として扱うための正規化。
  function normalizeName(s) {
    return String(s == null ? '' : s).normalize('NFKC').trim().toLowerCase();
  }

  function findCat(state, catId) {
    return state && Array.isArray(state.cats) ? state.cats.find(c => c && c.id === catId) || null : null;
  }

  // 名前から グループ・種類・季節 を推定する。判定できなければ null。
  // 戻り値のグループ・種類は PRESET_GROUPS / PRESET_TYPES に必ず含まれる。
  function guessItem(name) {
    const n = normalizeName(name);
    if (!n) return null;
    if (/ダウン|コート/.test(n)) return { g: 'ot', t: 'コート・ダウン', s: '冬' };
    if (/ブルゾン|ジャンパー|マウンテン/.test(n)) return { g: 'ot', t: 'ブルゾン・ジャンパー', s: '冬' };
    if (/ジャケット/.test(n)) return { g: 'ot', t: 'ジャケット', s: '通年' };
    // リーバイスの3桁のモデル番号（501・502 など）はジーンズ
    if (/ジーンズ|デニム|リーバイス|levi'?s\s*\d{3}/.test(n)) return { g: 'bt', t: 'ジーンズ', s: '通年' };
    if (/パンツ|パン|スラックス|チノ|カーゴ|ズボン|ショーツ/.test(n)) return { g: 'bt', t: 'パンツ', s: '通年' };
    if (/パーカー/.test(n)) return { g: 'tp', t: 'パーカー', s: '冬' };
    if (/ニット|セーター/.test(n)) return { g: 'tp', t: 'ニット', s: '冬' };
    if (/スウェット|トレーナー|フリース/.test(n)) return { g: 'tp', t: 'スウェット・フリース', s: '冬' };
    if (/長|ロンt/.test(n)) return { g: 'tp', t: '長袖T', s: '冬' };
    if (/半袖|tシャツ|ポロ|タンク/.test(n)) return { g: 'tp', t: '半袖T', s: '夏' };
    if (/シャツ/.test(n)) return { g: 'tp', t: 'シャツ', s: '通年' };
    return null;
  }

  // 服の属性を、未設定の項目は既定値で補って返す（cat は書き換えない）。
  function getMeta(cat, name) {
    const m = cat && cat.meta && Object.prototype.hasOwnProperty.call(cat.meta, name) ? cat.meta[name] : null;
    return Object.assign({}, DEFAULT_META, m || {});
  }

  function hasMetaStore(cat) {
    return !!(cat && (cat.meta || (Array.isArray(cat.groups) && cat.groups.length)));
  }

  // 「分類を始める」：このカテゴリでグループ・種類・服ごとの属性を使えるようにする。
  // 既存の服は、グループ未設定（g=null）の状態で始まる。
  function startGrouping(cat) {
    if (!cat || !Array.isArray(cat.items)) return fail('no-cat');
    if (Array.isArray(cat.groups) && cat.groups.length) return fail('already');
    cat.groups = PRESET_GROUPS.map(g => Object.assign({}, g));
    cat.types = {};
    Object.keys(PRESET_TYPES).forEach(k => { setOwn(cat.types, k, PRESET_TYPES[k].slice()); });
    cat.meta = cat.meta || {};
    cat.items.forEach(name => {
      if (!Object.prototype.hasOwnProperty.call(cat.meta, name)) setOwn(cat.meta, name, Object.assign({}, DEFAULT_META));
    });
    return ok();
  }

  function addGroup(cat, name, id) {
    if (!cat || !Array.isArray(cat.groups)) return fail('not-started');
    const nm = typeof name === 'string' ? name.trim() : '';
    if (!nm) return fail('empty');
    if (cat.groups.some(g => normalizeName(g.name) === normalizeName(nm))) return fail('duplicate');
    let gid = id;
    if (!gid) {
      let i = cat.groups.length + 1;
      while (cat.groups.some(g => g.id === 'g' + i)) i++;
      gid = 'g' + i;
    }
    if (cat.groups.some(g => g.id === gid)) return fail('duplicate-id');
    cat.groups.push({ id: gid, name: nm });
    cat.types = cat.types || {};
    setOwn(cat.types, gid, []);
    return ok({ id: gid });
  }

  function addType(cat, groupId, name) {
    if (!cat || !Array.isArray(cat.groups)) return fail('not-started');
    if (!cat.groups.some(g => g.id === groupId)) return fail('no-group');
    const nm = typeof name === 'string' ? name.trim() : '';
    if (!nm) return fail('empty');
    cat.types = cat.types || {};
    const list = typesOf(cat, groupId);
    setOwn(cat.types, groupId, list);
    if (list.some(t => normalizeName(t) === normalizeName(nm))) return fail('duplicate');
    list.push(nm);
    return ok();
  }

  // patch を現在の属性に適用した結果を検証して返す（cat は書き換えない）。
  function resolvePatch(cat, name, patch) {
    const cur = getMeta(cat, name);
    const next = Object.assign({}, cur);
    const p = patch || {};
    if ('g' in p) {
      if (p.g !== null && !(Array.isArray(cat.groups) && cat.groups.some(g => g.id === p.g))) return fail('no-group');
      next.g = p.g;
      // グループが変わって、今の種類が新しいグループに無ければ種類を外す（種類を同時に指定した場合は下で検証）
      if (!('t' in p) && !(next.g && typesOf(cat, next.g).includes(next.t))) next.t = '';
    }
    if ('t' in p) {
      const t = p.t == null ? '' : p.t;
      if (t !== '' && !(next.g && typesOf(cat, next.g).includes(t))) return fail('no-type');
      next.t = t;
    }
    if ('s' in p) {
      if (!SEASONS.includes(p.s)) return fail('bad-season');
      next.s = p.s;
    }
    if ('q' in p) {
      if (!Number.isInteger(p.q) || p.q < 1 || p.q > MAX_QTY) return fail('bad-qty');
      next.q = p.q;
    }
    if ('r' in p) {
      if (typeof p.r !== 'boolean') return fail('bad-retired');
      next.r = p.r;
    }
    if ('z' in p) {
      // 「提案に出さない」。falseは属性ごと外す（ブランドと同じく、無いのが既定）
      if (typeof p.z !== 'boolean') return fail('bad-flag');
      if (p.z) next.z = true; else delete next.z;
    }
    if ('b' in p) {
      // ブランドはカテゴリごとの一覧（cat.brands）から選ぶ。null は「未設定」（属性ごと外す）
      if (p.b !== null && !findBrand(cat, p.b)) return fail('no-brand');
      if (p.b === null) delete next.b; else next.b = p.b;
    }
    return ok({ meta: next });
  }

  // 服の属性を設定する。検証に失敗したら何も変更しない。
  function setMeta(cat, name, patch) {
    if (!cat || !Array.isArray(cat.items) || !cat.items.includes(name)) return fail('no-item');
    const res = resolvePatch(cat, name, patch);
    if (!res.ok) return res;
    cat.meta = cat.meta || {};
    setOwn(cat.meta, name, res.meta);
    return ok();
  }

  // 複数の服にまとめて同じ変更を適用する。1つでも検証に失敗したら、全体を適用しない。
  function bulkSetMeta(cat, names, patch) {
    if (!cat || !Array.isArray(cat.items)) return fail('no-cat');
    const list = dedupeValues(Array.isArray(names) ? names : []);
    const planned = [];
    for (const name of list) {
      if (!cat.items.includes(name)) return fail('no-item', { name });
      const res = resolvePatch(cat, name, patch);
      if (!res.ok) return Object.assign(res, { name });
      planned.push([name, res.meta]);
    }
    cat.meta = cat.meta || {};
    planned.forEach(([name, meta]) => { setOwn(cat.meta, name, meta); });
    return ok({ changed: planned.length });
  }

  // 名前からの推定案を作る（cat は書き換えない）。グループ未設定の服だけが対象。
  function suggestMeta(cat) {
    if (!cat || !Array.isArray(cat.items)) return [];
    return cat.items
      .filter(name => getMeta(cat, name).g == null)
      .map(name => {
        const g = guessItem(name);
        return g ? { name, g: g.g, t: g.t, s: g.s } : { name, unresolved: true };
      });
  }

  // 推定案を適用する。グループ・種類が今のカテゴリに無い案は飛ばす。
  function applyMeta(cat, proposals) {
    let applied = 0;
    let skipped = 0;
    (proposals || []).forEach(p => {
      if (!p || p.unresolved) { skipped++; return; }
      const res = setMeta(cat, p.name, { g: p.g, t: p.t, s: p.s });
      if (res.ok) applied++; else skipped++;
    });
    return { applied, skipped };
  }

  /* ---------- 名前変更・統合・削除（過去の記録も付け替える） ---------- */

  // 過去の記録の中の名前を、names のどれかなら target に付け替える。変えた記録の件数を返す。
  function rewriteLogNames(logs, catId, names, target) {
    let changed = 0;
    if (!logs || typeof logs !== 'object') return changed;
    Object.keys(logs).forEach(date => {
      const day = logs[date];
      const entry = day && typeof day === 'object' ? day[catId] : null;
      if (!entry || typeof entry !== 'object') return;
      let touched = false;
      if (Array.isArray(entry.v)) {
        if (entry.v.some(x => names.has(x))) {
          entry.v = dedupeValues(entry.v.map(x => (names.has(x) ? target : x)));
          touched = true;
        }
      } else if (typeof entry.v === 'string' && names.has(entry.v)) {
        entry.v = target;
        touched = true;
      }
      if (typeof entry.free === 'string' && names.has(entry.free)) {
        entry.free = target;
        touched = true;
      }
      if (touched) changed++;
    });
    return changed;
  }

  // 名前を変える。過去の記録の名前も一緒に書き換える。
  // 変更先が別の既存の服と同じ名前なら、何も変えず { error: 'exists' } を返す（統合は mergeItems で行う）。
  function renameItem(state, catId, oldName, newName) {
    const cat = findCat(state, catId);
    if (!cat || !Array.isArray(cat.items)) return fail('no-cat');
    const idx = cat.items.indexOf(oldName);
    if (idx < 0) return fail('no-item');
    const nn = typeof newName === 'string' ? newName.trim() : '';
    if (!nn) return fail('empty');
    if (nn === oldName) return ok({ logsChanged: 0 });
    const clash = cat.items.find(n => n !== oldName && normalizeName(n) === normalizeName(nn));
    if (clash !== undefined) return fail('exists', { existing: clash });

    cat.items[idx] = nn;
    if (cat.meta && Object.prototype.hasOwnProperty.call(cat.meta, oldName)) {
      const moved = cat.meta[oldName];
      delete cat.meta[oldName];
      setOwn(cat.meta, nn, moved);
    }
    const logsChanged = rewriteLogNames(state.logs, catId, new Set([oldName]), nn);
    return ok({ logsChanged });
  }

  // 複数の服を1つに統合する。targetName は、統合元のどれか・既存の別の服・新しい名前のいずれでもよい。
  // 属性は targetName が既存の服ならその属性、新しい名前なら一番前の統合元の属性を使う。
  // 着数は合算し、全部が手放した服のときだけ手放した扱いにする。過去の記録は付け替え、同じ日の重複は1回にする。
  function mergeItems(state, catId, sourceNames, targetName) {
    const cat = findCat(state, catId);
    if (!cat || !Array.isArray(cat.items)) return fail('no-cat');
    const target = typeof targetName === 'string' ? targetName.trim() : '';
    if (!target) return fail('empty');
    const sources = dedupeValues(Array.isArray(sourceNames) ? sourceNames : []);
    if (!sources.length) return fail('no-item');
    if (!sources.every(n => cat.items.includes(n))) return fail('no-item');

    // 入力と完全に同じ名前の服があればそれを、無ければ全角・半角などの違いだけの服を、変更先にする
    const existing = cat.items.includes(target) ? target : cat.items.find(n => normalizeName(n) === normalizeName(target));
    const finalName = existing !== undefined ? existing : target;
    const fold = new Set(sources);
    if (existing !== undefined) fold.add(existing);

    const ordered = cat.items.filter(n => fold.has(n));
    const first = cat.items.indexOf(ordered[0]);
    const metas = ordered.map(n => getMeta(cat, n));
    // 着数は1項目あたり上限がある。合計が超えるなら、黙って切り捨てずに、何も変えずに断る。
    const totalQty = metas.reduce((sum, m) => sum + m.q, 0);
    if (totalQty > MAX_QTY) return fail('qty-overflow', { total: totalQty });
    const base = existing !== undefined ? getMeta(cat, existing) : metas[0];
    const merged = Object.assign({}, base, { q: totalQty, r: metas.every(m => m.r) });
    // 「提案に出さない」は、統合する服が全部そうのときだけ残す（1つでも出す服があれば、統合後も出す）
    if (metas.every(m => m.z)) merged.z = true; else delete merged.z;
    // ブランドは、変更先（または一番前の統合元）の設定を使う。未設定なら、統合する服のうち最初に設定のあるものを引き継ぐ
    if (merged.b == null) {
      const withBrand = metas.find(m => m.b != null);
      if (withBrand) merged.b = withBrand.b; else delete merged.b;
    }

    const before = cat.items.slice(0, first).filter(n => !fold.has(n));
    const after = cat.items.slice(first).filter(n => !fold.has(n));
    cat.items = before.concat([finalName], after);

    if (hasMetaStore(cat)) {
      cat.meta = cat.meta || {};
      fold.forEach(n => { delete cat.meta[n]; });
      setOwn(cat.meta, finalName, merged);
    }
    const logsChanged = rewriteLogNames(state.logs, catId, fold, finalName);
    return ok({ name: finalName, merged: fold.size - (fold.has(finalName) ? 1 : 0), logsChanged, qty: totalQty });
  }

  // 記録に1度でも使われている名前か（v と自由記入の両方を見る）。
  function isItemUsed(logs, catId, name) {
    if (!logs || typeof logs !== 'object') return false;
    return Object.keys(logs).some(date => {
      const day = logs[date];
      const entry = day && typeof day === 'object' ? day[catId] : null;
      if (!entry || typeof entry !== 'object') return false;
      if (Array.isArray(entry.v) && entry.v.includes(name)) return true;
      if (typeof entry.v === 'string' && entry.v === name) return true;
      return entry.free === name;
    });
  }

  // 服を削除する。記録のある服は削除できない（統計を残すため。手放した扱いにする）。
  function deleteItem(state, catId, name) {
    const cat = findCat(state, catId);
    if (!cat || !Array.isArray(cat.items)) return fail('no-cat');
    if (!cat.items.includes(name)) return fail('no-item');
    if (isItemUsed(state.logs, catId, name)) return fail('used');
    cat.items = cat.items.filter(n => n !== name);
    if (cat.meta) delete cat.meta[name];
    return ok();
  }

  // 服を追加する。分類を始めているカテゴリでは、名前から推定した グループ・種類・季節 を設定する。
  // 同じ名前（全角・半角などの違いを含む）がすでにあれば断る。
  function addItem(cat, name) {
    if (!cat || !Array.isArray(cat.items)) return fail('no-cat');
    const nm = typeof name === 'string' ? name.trim() : '';
    if (!nm) return fail('empty');
    const clash = cat.items.find(n => normalizeName(n) === normalizeName(nm));
    if (clash !== undefined) return fail('exists', { existing: clash });
    cat.items.push(nm);
    const grouped = Array.isArray(cat.groups) && cat.groups.length > 0;
    const brand = matchBrandForName(cat, nm); // 登録済みのブランドが、名前の先頭などに含まれていれば、自動で設定する
    if (grouped || brand) {
      cat.meta = cat.meta || {};
      const meta = Object.assign({}, DEFAULT_META);
      if (grouped) {
        const g = guessItem(nm);
        if (g && cat.groups.some(x => x.id === g.g)) {
          meta.g = g.g;
          meta.s = g.s;
          if (typesOf(cat, g.g).includes(g.t)) meta.t = g.t;
        }
      }
      if (brand) meta.b = brand.id;
      setOwn(cat.meta, nm, meta);
    }
    return ok({ name: nm });
  }

  // 服の管理の対象になるカテゴリ。
  //   ・分類を始めたカテゴリ（groups がある）。種類をあとから変えても、服が空になっても対象のまま。
  //     （カテゴリの編集画面は、分類を始めたカテゴリの服の編集を「服の管理」へ案内するため、届かなくならないようにする）
  //   ・種類が「ファッション」で、服が1つ以上あるカテゴリ（これから分類を始める候補）。
  // 食事・サプリなどは、分類を始めていなければ対象外（初期のグループ「トップス／ボトムス／アウター」は服用のため）。
  function wardrobeCategories(state) {
    const started = c => Array.isArray(c.groups) && c.groups.length > 0;
    return state && Array.isArray(state.cats)
      ? state.cats.filter(c => c && Array.isArray(c.items) && (started(c) || (c.type === 'fashion' && c.items.length > 0)))
      : [];
  }

  // 記録画面で選べる服。手放した服は隠す（ただし、その日にすでに選ばれている服は残す）。
  function visibleItems(cat, selectedNames) {
    const items = cat && Array.isArray(cat.items) ? cat.items : [];
    const selected = new Set(Array.isArray(selectedNames) ? selectedNames : []);
    return items.filter(n => !getMeta(cat, n).r || selected.has(n));
  }

  // 現役の服（手放していない服）。バリエーション率やおすすめの対象。
  function activeItems(cat) {
    const items = cat && Array.isArray(cat.items) ? cat.items : [];
    return items.filter(n => !getMeta(cat, n).r);
  }

  function ownGet(obj, key, fallback) {
    return obj && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : fallback;
  }

  // 服の管理画面の一覧。絞り込み・並べ替えをして返す。
  //   opts: { q: 検索語, group: 'all'|'none'|グループID, brand: 'all'|'none'|ブランドID, status: 'active'|'kept'(出さない)|'gone'|'all',
  //           sort: 'order'|'name'|'group'|'type'|'brand'|'season'|'qty'|'status'|'count'|'last', dir: 'asc'|'desc' }
  function wardrobeRows(cat, logs, opts) {
    const o = Object.assign({ q: '', group: 'all', brand: 'all', status: 'active', sort: 'order', dir: 'asc' }, opts);
    if (!cat || !Array.isArray(cat.items)) return [];
    const counts = countUsage(logs, cat.id, null);
    const last = lastUsed(logs, cat.id);
    const q = normalizeName(o.q);
    let rows = cat.items.map((name, order) => {
      const m = getMeta(cat, name);
      return { name, order, g: m.g, t: m.t, b: m.b == null ? null : m.b, s: m.s, q: m.q, r: m.r, z: m.z === true, count: ownGet(counts, name, 0), last: ownGet(last, name, '') };
    });
    rows = rows.filter(r => {
      if (q && !normalizeName(r.name).includes(q)) return false;
      if (o.status === 'active' && r.r) return false;
      if (o.status === 'gone' && !r.r) return false;
      if (o.status === 'kept' && (r.r || !r.z)) return false;
      if (o.brand === 'none' && r.b != null) return false;
      if (o.brand !== 'all' && o.brand !== 'none' && r.b !== o.brand) return false;
      if (o.group === 'none') return r.g == null;
      if (o.group !== 'all') return r.g === o.group;
      return true;
    });
    // ブランド順：表示名（略称があれば略称）の五十音順。未設定は最後
    const brandRank = new Map((Array.isArray(cat.brands) ? cat.brands : [])
      .slice().sort((a, b) => brandText(a).localeCompare(brandText(b), 'ja')).map((b, i) => [b.id, i]));
    const groupIndex = new Map((Array.isArray(cat.groups) ? cat.groups : []).map((g, i) => [g.id, i]));
    const keyOf = {
      order: r => r.order,
      name: r => r.name,
      group: r => (r.g != null && groupIndex.has(r.g) ? groupIndex.get(r.g) : Infinity),
      type: r => r.t,
      brand: r => (r.b != null && brandRank.has(r.b) ? brandRank.get(r.b) : Infinity),
      season: r => SEASONS.indexOf(r.s),
      qty: r => r.q,
      status: r => (r.r ? 2 : r.z ? 1 : 0),
      count: r => r.count,
      last: r => r.last
    }[o.sort] || (r => r.order);
    const sign = o.dir === 'desc' ? -1 : 1;
    // グループ・ブランドが未設定の服は、昇順でも降順でも最後にする（空の値は常に最後。未設定だけ見たいときは絞り込みを使う）
    const unsetLast = o.sort === 'group' || o.sort === 'brand';
    rows.sort((a, b) => {
      const x = keyOf(a), y = keyOf(b);
      if (unsetLast && (x === Infinity) !== (y === Infinity)) return x === Infinity ? 1 : -1;
      let c;
      if (typeof x === 'string' || typeof y === 'string') c = String(x).localeCompare(String(y), 'ja');
      else c = x === y ? 0 : (x < y ? -1 : 1);
      return c * sign || a.order - b.order;
    });
    return rows;
  }

  // 統合した場合の結果を、実際には変更せずに確認する（確認画面用）。
  function previewMerge(state, catId, sourceNames, targetName) {
    return mergeItems(JSON.parse(JSON.stringify(state)), catId, sourceNames, targetName);
  }

  /* ---------- ブランド（カテゴリごとの一覧。服に1つ付ける） ----------
   *   cat.brands : [{ id, name(正式名称), short(略称。任意) }]
   *   meta.b     : ブランドID（未設定なら属性なし）
   * 表や選択欄など狭いところは略称（あれば）、設定や絞り込みの一覧では正式名称を出す。
   * ---------------------------------------------------------------- */

  // 名前からの推定に使う、よく知られたブランド（正式名称と、名前に含まれやすい表記）。
  const BRAND_DICTIONARY = [
    { name: 'Nike', keys: ['ナイキ', 'nike'] },
    { name: 'New Balance', keys: ['ニューバランス', 'new balance', 'newbalance'] },
    { name: 'Cole Haan', keys: ['コールハーン', 'cole haan', 'colehaan'] },
    { name: 'THE NORTH FACE', keys: ['ノースフェース', 'ノースフェイス', 'north face', 'northface'] },
    { name: 'adidas', keys: ['アディダス', 'adidas'] },
    { name: 'PUMA', keys: ['プーマ', 'puma'] },
    { name: 'Converse', keys: ['コンバース', 'converse'] },
    { name: 'VANS', keys: ['バンズ', 'vans'] },
    { name: 'Champion', keys: ['チャンピオン', 'champion'] },
    { name: 'LACOSTE', keys: ['ラコステ', 'lacoste'] },
    { name: "Levi's", keys: ['リーバイス', "levi's", 'levis'] },
    { name: 'Theory', keys: ['セオリー', 'theory'] },
    { name: 'UNIQLO', keys: ['ユニクロ', 'uniqlo'] },
    { name: 'Ralph Lauren', keys: ['ラルフローレン', 'ralph lauren'] },
    { name: 'BEAMS', keys: ['ビームス', 'beams'] },
    { name: 'UNITED ARROWS', keys: ['ユナイテッドアローズ', 'united arrows'] },
    { name: 'Paul Smith', keys: ['ポールスミス', 'paul smith'] },
    { name: 'Tom Wood', keys: ['トムウッド', 'tom wood'] },
    { name: 'CASIO', keys: ['カシオ', 'casio', 'オシアナス', 'oceanus', 'ocw-', 'mtg-'] }, // OCW-・MTG- はカシオの型番
    { name: 'Google', keys: ['pixel watch'] },
    { name: 'G-SHOCK', keys: ['g-shock', 'gshock', 'ジーショック'] },
    { name: 'SEIKO', keys: ['セイコー', 'seiko'] },
    { name: 'CITIZEN', keys: ['シチズン', 'citizen'] }
  ];

  const isAscii = k => /^[\x00-\x7f]+$/.test(k);
  const escapeRe = k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 辞書のキーが名前に含まれるか。英字のキーは、前が英数字でない位置（先頭や日本語の直後）だけを見る。
  function hasDictKey(n, key) {
    const k = normalizeName(key);
    return isAscii(k) ? new RegExp('(^|[^a-z0-9])' + escapeRe(k)).test(n) : n.includes(k);
  }

  function dictionaryBrand(name) {
    const n = normalizeName(name);
    if (!n) return null;
    return BRAND_DICTIONARY.find(e => e.keys.some(k => hasDictKey(n, k))) || null;
  }

  // 一覧・選択欄に出す表示名（略称があれば略称）。
  function brandText(brand) { return brand ? (brand.short || brand.name) : ''; }
  function brandLabel(cat, id) { return brandText(findBrand(cat, id)); }

  function findBrand(cat, id) {
    return (cat && Array.isArray(cat.brands) ? cat.brands.find(b => b && b.id === id) : undefined) || null;
  }

  // 正式名称または略称が label と同じブランド（全角・半角などの違いは同じとみなす）。
  function findBrandByLabel(cat, label) {
    const n = normalizeName(label);
    if (!n || !cat || !Array.isArray(cat.brands)) return null;
    return cat.brands.find(b => b && (normalizeName(b.name) === n || (b.short && normalizeName(b.short) === n))) || null;
  }

  // 名前と略称が、ほかのブランドの名前・略称と重ならないか。
  function brandConflict(cat, name, short, exceptId) {
    const taken = new Set();
    (cat.brands || []).forEach(b => {
      if (b.id === exceptId) return;
      taken.add(normalizeName(b.name));
      if (b.short) taken.add(normalizeName(b.short));
    });
    return taken.has(normalizeName(name)) || (!!short && taken.has(normalizeName(short)));
  }

  function addBrand(cat, name, short, id) {
    if (!cat || typeof cat !== 'object') return fail('no-cat');
    const nm = typeof name === 'string' ? name.trim() : '';
    if (!nm) return fail('empty');
    let sh = typeof short === 'string' ? short.trim() : '';
    if (normalizeName(sh) === normalizeName(nm)) sh = '';
    if (!Array.isArray(cat.brands)) cat.brands = [];
    if (brandConflict(cat, nm, sh, null)) return fail('duplicate');
    let bid = id;
    if (!bid) {
      let i = cat.brands.length + 1;
      while (cat.brands.some(b => b.id === 'b' + i)) i++;
      bid = 'b' + i;
    }
    if (cat.brands.some(b => b.id === bid)) return fail('duplicate-id');
    cat.brands.push({ id: bid, name: nm, short: sh });
    return ok({ id: bid });
  }

  // ブランドの正式名称・略称を変える。付いている服は、IDで結び付いているので、そのまま付け替わる。
  function updateBrand(cat, id, patch) {
    const b = findBrand(cat, id);
    if (!b) return fail('no-brand');
    const p = patch || {};
    const nm = 'name' in p ? (typeof p.name === 'string' ? p.name.trim() : '') : b.name;
    if (!nm) return fail('empty');
    let sh = 'short' in p ? (typeof p.short === 'string' ? p.short.trim() : '') : (b.short || '');
    if (normalizeName(sh) === normalizeName(nm)) sh = '';
    if (brandConflict(cat, nm, sh, id)) return fail('duplicate');
    b.name = nm;
    b.short = sh;
    return ok();
  }

  // ブランドごとの服の数（手放した服を含む）。
  function brandCounts(cat) {
    const counts = new Map();
    if (!cat || !cat.meta) return {};
    Object.keys(cat.meta).forEach(name => {
      const m = cat.meta[name];
      if (m && typeof m === 'object' && m.b != null) counts.set(m.b, (counts.get(m.b) || 0) + 1);
    });
    return Object.fromEntries(counts);
  }

  // 使っていないブランドだけ削除できる。
  function deleteBrand(cat, id) {
    if (!findBrand(cat, id)) return fail('no-brand');
    const n = ownGet(brandCounts(cat), id, 0);
    if (n > 0) return fail('used', { count: n });
    cat.brands = cat.brands.filter(b => b.id !== id);
    return ok();
  }

  // 登録済みのブランドのうち、名前に含まれているもの。ユーザーが付けた名前・略称は、英字なら名前の先頭、
  // 日本語なら名前のどこかに含まれていれば当てはまる（「Levi's 502 US」が略称「US」に当たらないよう、英字は先頭だけを見る）。
  // 辞書にあるブランドは、辞書の表記（ナイキ・nike など）でも当てはまる。
  function matchBrandForName(cat, name) {
    if (!cat || !Array.isArray(cat.brands) || !cat.brands.length) return null;
    const n = normalizeName(name);
    if (!n) return null;
    for (const b of cat.brands) {
      const labels = [b.name, b.short].filter(Boolean).map(normalizeName);
      for (const k of labels) {
        if (k.length < 2) continue;
        if (isAscii(k) ? n.startsWith(k) : n.includes(k)) return b;
      }
      const entry = BRAND_DICTIONARY.find(e => labels.includes(normalizeName(e.name)));
      if (entry && entry.keys.some(k => hasDictKey(n, k))) return b;
    }
    return null;
  }

  // 名前の先頭の英字（2文字以上）。例：「Theory長黒」→ Theory、「PS緑長T」→ PS。
  // ハイフンや数字の手前までを見る（型番「AB-1」「AB-2」を、同じ「AB」として数えるため）。
  function leadingLatin(name) {
    const raw = String(name == null ? '' : name).normalize('NFKC').trim();
    const m = /^[A-Za-z][A-Za-z'.&]*/.exec(raw);
    const t = m ? m[0].replace(/[.&']+$/, '') : '';
    return t.length >= 2 ? t : '';
  }

  // ブランド未設定の服に、名前からブランドの案を作る（cat は書き換えない）。
  //   ①登録済みのブランドが名前に含まれていれば、そのブランド
  //   ②辞書にあるブランドがあれば、その正式名称
  //   ③名前の先頭の英字が、同じカテゴリで2つ以上の服に共通していれば、その英字（1つだけの服は推定しない）
  // 戻り値: [{ name: 服の名前, brand: ブランド名, id: 登録済みなら ID / 未登録なら null }]
  function suggestBrands(cat) {
    if (!cat || !Array.isArray(cat.items)) return [];
    const counts = new Map();
    cat.items.forEach(n => {
      if (dictionaryBrand(n)) return;
      const t = leadingLatin(n).toLowerCase();
      if (t) counts.set(t, (counts.get(t) || 0) + 1);
    });
    const out = [];
    cat.items.forEach(n => {
      if (getMeta(cat, n).b != null) return;
      let existing = matchBrandForName(cat, n);
      let brand = existing ? existing.name : null;
      if (!brand) {
        const d = dictionaryBrand(n);
        if (d) brand = d.name;
        else {
          const t = leadingLatin(n);
          if (t && counts.get(t.toLowerCase()) >= 2) brand = t;
        }
        existing = brand ? findBrandByLabel(cat, brand) : null;
      }
      if (brand) out.push({ name: n, brand: existing ? existing.name : brand, id: existing ? existing.id : null });
    });
    return out;
  }

  // 推定案を適用する。未登録のブランドは、正式名称として登録する（略称は、あとで付けられる）。
  function applyBrands(cat, proposals) {
    let applied = 0, created = 0, skipped = 0;
    (proposals || []).forEach(p => {
      if (!p || typeof p.brand !== 'string' || !cat || !cat.items.includes(p.name)) { skipped++; return; }
      let b = findBrandByLabel(cat, p.brand);
      if (!b) {
        const r = addBrand(cat, p.brand, '');
        if (!r.ok) { skipped++; return; }
        b = findBrand(cat, r.id);
        created++;
      }
      if (setMeta(cat, p.name, { b: b.id }).ok) applied++; else skipped++;
    });
    return { applied, created, skipped };
  }

  // cat.brands の不正な値を直す。直した件数を返す。
  function repairBrands(cat) {
    if (cat.brands === undefined) return 0;
    let fixed = 0;
    if (!Array.isArray(cat.brands)) { cat.brands = []; return 1; }
    const seen = new Set();
    const clean = [];
    cat.brands.forEach(b => {
      const valid = b && typeof b === 'object' && !Array.isArray(b) && typeof b.id === 'string' && b.id && typeof b.name === 'string' && b.name.trim() && !seen.has(b.id);
      if (!valid) { fixed++; return; }
      seen.add(b.id);
      const short = typeof b.short === 'string' ? b.short : '';
      if (short !== b.short) fixed++;
      clean.push({ id: b.id, name: b.name, short });
    });
    cat.brands = clean;
    return fixed;
  }

  /* ---------- 記録画面（服の選択）の表示 ---------- */

  // 記録する日の月から、季節の切り替えの初期値を決める。
  //   6〜9月：夏 ／ 11〜3月：冬 ／ 4・5・10月：すべて（夏の服も冬の服も出す。急に暑く・寒くなる時期のため）
  // 日付が読めなければ「すべて」。
  function defaultSeasonView(dateStr) {
    const m = /^\d{4}-(\d{2})-\d{2}$/.exec(String(dateStr || ''));
    const month = m ? Number(m[1]) : 0;
    if (month >= 6 && month <= 9) return '夏';
    if (month === 11 || month === 12 || (month >= 1 && month <= 3)) return '冬';
    return 'all';
  }

  // 記録している日（today）より前の記録だけで、服ごとの最後に着た日と回数を数える（その日自身と、それより後は使わない）。
  function usageBefore(cat, logs, today) {
    const lastSeen = new Map(), counts = new Map();
    Object.keys(logs && typeof logs === 'object' ? logs : {}).forEach(date => {
      if (date >= today) return;
      const day = logs[date];
      const entry = day && typeof day === 'object' ? day[cat && cat.id] : null;
      entryValues(entry).forEach(n => {
        counts.set(n, (counts.get(n) || 0) + 1);
        if (!lastSeen.has(n) || lastSeen.get(n) < date) lastSeen.set(n, date);
      });
    });
    return { lastSeen, counts };
  }

  // 平らな選択一覧（分類を使わないカテゴリ。時計・靴・食事など、選ぶ項目のあるすべてのカテゴリ）の並び替えの種類。
  // ファッションは「着ていない順」、それ以外は「久しぶり順」と呼ぶ。
  function sortModes(cat) {
    const fashion = !!cat && cat.type === 'fashion';
    return [
      { id: 'order', label: '登録順' },
      { id: 'idle', label: fashion ? '着ていない順' : '久しぶり順' },
      { id: 'few', label: '回数が少ない順' }
    ];
  }

  // 既定の並び：ファッション（バランスよく着たい）は「着ていない順」、それ以外は登録順（食事・サプリなどは決まった並びのほうが選びやすい）。
  function defaultSortMode(cat) { return cat && cat.type === 'fashion' ? 'idle' : 'order'; }

  // 平らな選択一覧の並び替え。cat・logs は書き換えない。
  //   opts: { names: 並べる名前の配列, mode: 'order'|'idle'|'few', today: 記録している日 }
  //   ・idle：一度も着ていない（記録の無い）項目が先頭、次に最後に着た日が古い順。few：着数で割った1着あたりの回数が少ない順（同じなら最後に着た日が古い順）
  //   ・「出さない」項目（meta.z）は、どの並びでも最後に回す。知らないモードは登録順
  //   ・記録している日より前の記録だけで数える。戻り値: [{ name, count, perPiece, last, days }]（daysは一度も無ければ null）
  function sortItems(cat, logs, opts) {
    const o = Object.assign({ names: [], mode: 'order', today: '' }, opts);
    const items = cat && Array.isArray(cat.items) ? cat.items : [];
    const order = new Map(items.map((n, i) => [n, i]));
    const { lastSeen, counts } = usageBefore(cat, logs, o.today);
    const rows = (Array.isArray(o.names) ? o.names : []).map((name, given) => {
      const count = counts.get(name) || 0;
      const last = lastSeen.get(name) || '';
      const m = getMeta(cat, name);
      return { name, count, perPiece: Math.round(count / m.q * 10) / 10, last, days: last ? daysBetween(last, o.today) : null,
        _z: m.z === true, _p: count / m.q, _o: order.has(name) ? order.get(name) : 1e9 + given };
    });
    const byLast = (a, b) => (a.last === b.last ? 0 : !a.last ? -1 : !b.last ? 1 : a.last < b.last ? -1 : 1);
    rows.sort((a, b) => {
      if (a._z !== b._z) return a._z ? 1 : -1;
      if (o.mode === 'idle') return byLast(a, b) || a._o - b._o;
      if (o.mode === 'few') return (a._p - b._p) || byLast(a, b) || a._o - b._o;
      return a._o - b._o;
    });
    return rows.map(r => ({ name: r.name, count: r.count, perPiece: r.perPiece, last: r.last, days: r.days }));
  }

  // ブランドでの絞り込み。brand は 'all'（絞らない・未指定も同じ）／'none'（ブランドなし）／ブランドID。
  function brandMatch(cat, name, brand) {
    if (brand == null || brand === 'all') return true;
    const b = getMeta(cat, name).b;
    return brand === 'none' ? b == null : b === brand;
  }

  // 絞り込みの選択肢。渡した服（names）で使われているブランドだけを、表示名（略称があれば略称）の五十音順に、件数つきで返す。
  //   options: [{ id, label（正式名称。略称があれば「正式名称（略称）」）, count }]、noneCount: ブランドなしの件数、
  //   choices: 選べる選択肢の数（ブランドの数＋ブランドなしがあれば1）。2以上のときだけ、絞り込みの意味がある。
  function brandOptions(cat, names) {
    const counts = new Map();
    let noneCount = 0;
    (Array.isArray(names) ? names : []).forEach(n => {
      const id = getMeta(cat, n).b;
      if (id == null || !findBrand(cat, id)) noneCount++;
      else counts.set(id, (counts.get(id) || 0) + 1);
    });
    const options = Array.from(counts.entries())
      .map(([id, count]) => { const b = findBrand(cat, id); return { id, count, label: b.short ? `${b.name}（${b.short}）` : b.name, _k: brandText(b) }; })
      .sort((a, b) => a._k.localeCompare(b._k, 'ja'))
      .map(o => ({ id: o.id, label: o.label, count: o.count }));
    return { options, noneCount, choices: options.length + (noneCount > 0 ? 1 : 0) };
  }

  // 記録画面で服を選ぶための並び。cat は書き換えない。
  //   opts: { selected: 選択中の名前の配列, season: '夏'|'冬'|'all', q: 検索語,
  //           today: 今日の日付, excludeDate: 最近着た服の判定から除く日（記録中の日）, recentDays: 30, recentMax: 8 }
  //   ・手放した服は出さない（選択中の服は残す）
  //   ・季節の切り替えは、その季節と「通年」の服を出す（選択中の服は残す）。検索中は、季節に関係なく全部から探す
  //   ・「最近着た服」は、季節に関係なく、直近 recentDays 日に着た服を新しい順に recentMax 件まで（「出さない」服は外す）
  //   ・グループ → 種類の順に並べる。グループが未設定の服は「未分類」にまとめる
  // 戻り値: { recent, groups: [{ id, name, count, types: [{ type, items }] }], hiddenBySeason, searching }
  function pickerSections(cat, logs, opts) {
    const o = Object.assign({ selected: [], season: 'all', q: '', brand: 'all', today: '', excludeDate: '', recentDays: 30, recentMax: 8 }, opts);
    const items = cat && Array.isArray(cat.items) ? cat.items : [];
    const selected = new Set(o.selected);
    const q = normalizeName(o.q);
    const searching = q !== '';
    const metaOf = name => getMeta(cat, name);
    const matches = name => {
      if (!searching) return true;
      if (normalizeName(name).includes(q)) return true;
      const b = findBrand(cat, metaOf(name).b);
      return !!b && (normalizeName(b.name).includes(q) || (!!b.short && normalizeName(b.short).includes(q)));
    };
    const seasonOk = name => o.season === 'all' || metaOf(name).s === '通年' || metaOf(name).s === o.season;
    // 手放した服は、選択中でなければ出さない。ブランドで絞り込んでいるときは、そのブランドの服だけ（一覧・最近着た服・季節の件数のすべてに効く）
    const candidates = items.filter(n => (!metaOf(n).r || selected.has(n)) && brandMatch(cat, n, o.brand));
    const visible = candidates.filter(n => matches(n) && (searching || seasonOk(n) || selected.has(n)));
    const hiddenBySeason = searching ? 0 : candidates.filter(n => !seasonOk(n) && !selected.has(n)).length;

    // 最近着た服（記録中の日は除く）
    let recent = [];
    if (!searching && o.today) {
      const from = shiftDate(o.today, -o.recentDays);
      const lastSeen = new Map();
      Object.keys(logs && typeof logs === 'object' ? logs : {}).forEach(date => {
        if (date === o.excludeDate || date < from || date > o.today) return;
        const day = logs[date];
        const entry = day && typeof day === 'object' ? day[cat.id] : null;
        entryValues(entry).forEach(n => { if (!lastSeen.has(n) || lastSeen.get(n) < date) lastSeen.set(n, date); });
      });
      const order = new Map(items.map((n, i) => [n, i]));
      recent = candidates
        .filter(n => lastSeen.has(n) && !metaOf(n).z) // 「出さない」服は、上の列のどの並びにも出さない（8件に絞る前に外す）
        .sort((a, b) => (lastSeen.get(a) < lastSeen.get(b) ? 1 : lastSeen.get(a) > lastSeen.get(b) ? -1 : order.get(a) - order.get(b)))
        .slice(0, o.recentMax);
    }

    // 着ていない服の列（しばらく着ていない順／回数が少ない順）。
    //   対象は今の季節（と通年）の現役の服で、「提案に出さない」服は選択中でも外す。記録している日より前の記録だけで数える。
    let rare = [];
    if (!searching && o.today && (o.rareMode === 'idle' || o.rareMode === 'few')) {
      const { lastSeen, counts } = usageBefore(cat, logs, o.today);
      const order = new Map(items.map((n, i) => [n, i]));
      const list = items
        .filter(n => !metaOf(n).r && !metaOf(n).z && seasonOk(n) && brandMatch(cat, n, o.brand))
        .map(n => {
          const count = counts.get(n) || 0;
          const q = metaOf(n).q;
          const last = lastSeen.get(n) || '';
          return { name: n, count, perPiece: Math.round(count / q * 10) / 10, last, days: last ? daysBetween(last, o.today) : null, _p: count / q, _o: order.get(n) };
        });
      const byLast = (a, b) => (a.last === b.last ? 0 : !a.last ? -1 : !b.last ? 1 : a.last < b.last ? -1 : 1); // 一度も着ていない服が先頭、次に古い順
      list.sort((a, b) => (o.rareMode === 'few' ? (a._p - b._p) || byLast(a, b) : byLast(a, b)) || a._o - b._o);
      rare = list.slice(0, o.recentMax).map(r => ({ name: r.name, count: r.count, perPiece: r.perPiece, last: r.last, days: r.days }));
    }

    const groups = [];
    const known = new Set();
    (Array.isArray(cat && cat.groups) ? cat.groups : []).forEach(g => {
      known.add(g.id);
      groups.push({ id: g.id, name: g.name, names: visible.filter(n => metaOf(n).g === g.id) });
    });
    groups.push({ id: null, name: '未分類', names: visible.filter(n => !known.has(metaOf(n).g)) });
    return {
      recent,
      rare,
      groups: groups.filter(g => g.names.length).map(g => {
        const list = g.id == null ? [] : typesOf(cat, g.id);
        const typeOf = n => (list.includes(metaOf(n).t) ? metaOf(n).t : '');
        const types = list.concat(['']).map(t => ({ type: t, items: g.names.filter(n => typeOf(n) === t) })).filter(t => t.items.length);
        return { id: g.id, name: g.name, count: g.names.length, types };
      }),
      hiddenBySeason,
      searching
    };
  }

  /* ---------- 期間別の集計 ---------- */

  const PERIOD_DAYS = { '30d': 30, '90d': 90, '6m': 180, '1y': 365 };

  function pad2(n) { return String(n).padStart(2, '0'); }

  // 'YYYY-MM-DD' を日数ぶんずらす（夏時間などの影響を受けない UTC 計算）。
  function shiftDate(dateStr, days) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d) + days * 86400000);
    return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
  }

  // 集計期間（今日を含む直近 N 日）。'all' は null（期間の制限なし）。
  function periodRange(period, todayStr) {
    if (period === 'all') return null;
    const n = PERIOD_DAYS[period];
    if (!n) throw new RangeError('unknown period: ' + period);
    return { from: shiftDate(todayStr, -(n - 1)), to: todayStr };
  }

  function inRange(date, range) {
    return !range || (date >= range.from && date <= range.to);
  }

  function entryValues(entry) {
    if (!entry || typeof entry !== 'object') return [];
    if (Array.isArray(entry.v)) return dedupeValues(entry.v);
    if (typeof entry.v === 'string' && entry.v) return [entry.v];
    return [];
  }

  // 服ごとの着用回数（同じ日の重複は1回）。range が null なら全期間。
  function countUsage(logs, catId, range) {
    const counts = new Map();
    if (!logs || typeof logs !== 'object') return {};
    Object.keys(logs).forEach(date => {
      if (!inRange(date, range)) return;
      const day = logs[date];
      const entry = day && typeof day === 'object' ? day[catId] : null;
      entryValues(entry).forEach(name => counts.set(name, (counts.get(name) || 0) + 1));
    });
    return Object.fromEntries(counts);
  }

  // そのカテゴリの記録が、いつのものでも1件でもあるか。
  function hasLogs(logs, catId) {
    if (!logs || typeof logs !== 'object') return false;
    return Object.keys(logs).some(date => { const day = logs[date]; return !!(day && typeof day === 'object' && day[catId]); });
  }

  // 服ごとの最終着用日（全期間）。
  function lastUsed(logs, catId) {
    const last = new Map();
    if (!logs || typeof logs !== 'object') return {};
    Object.keys(logs).forEach(date => {
      const day = logs[date];
      const entry = day && typeof day === 'object' ? day[catId] : null;
      entryValues(entry).forEach(name => {
        if (!last.has(name) || last.get(name) < date) last.set(name, date);
      });
    });
    return Object.fromEntries(last);
  }

  /* ---------- ファッションの統計 ---------- */

  function daysBetween(a, b) {
    const t = s => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d); };
    return Math.round((t(b) - t(a)) / 86400000);
  }

  const PERIOD_NAMES = { '30d': '直近30日', '90d': '直近90日', '6m': '直近半年', '1y': '直近1年' };

  // 画面に出す集計期間の表示。全期間は、最初の記録日（firstDate）から。
  function periodLabel(period, todayStr, firstDate) {
    const md = d => Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10));
    const ymd = d => d.slice(0, 4) + '/' + md(d);
    if (period === 'all') return firstDate ? `全期間（${ymd(firstDate)}〜）` : '全期間';
    const r = periodRange(period, todayStr);
    const sameYear = r.from.slice(0, 4) === r.to.slice(0, 4);
    return `${PERIOD_NAMES[period]}（${sameYear ? md(r.from) + '〜' + md(r.to) : ymd(r.from) + '〜' + ymd(r.to)}）`;
  }

  // ファッションのカテゴリの統計を、グループ別にまとめる。cat・logs は書き換えない。
  //   opts: { period: '30d'|'90d'|'6m'|'1y'|'all', today, season: '夏'|'冬'|'all'（今の季節の見方）, idleDays: 14 }
  //   ・着用回数・延べ回数・1着あたりは、period の範囲の記録から。手放した服は、その期間に着ていれば残す（印つき）
  //   ・バリエーションと提案は、「今の季節（と通年）の現役の服」だけが対象。提案は期間に関係なく全記録で判定する
  //     （冬に「夏の服を着ていない」と言わない／期間を狭めても「最後に着たのが何日前か」は変わらない）
  //   ・グループが未設定の服と、一覧に無い名前（記録だけに残っている名前）は「未分類」に入れる
  //   ・分類を使わないカテゴリは、名前が空の1つのまとまりとして扱う
  // 戻り値: { period, range, groups: [{ id, name, activeCount, pieces, wears, items: [...], variety, tips }] }
  function fashionStats(cat, logs, opts) {
    const o = Object.assign({ period: 'all', today: '', season: 'all', idleDays: 14 }, opts);
    const items = cat && Array.isArray(cat.items) ? cat.items : [];
    const range = periodRange(o.period, o.today);
    const counts = new Map(Object.entries(countUsage(logs, cat && cat.id, range)));
    const lastMap = new Map(Object.entries(lastUsed(logs, cat && cat.id)));
    const order = new Map(items.map((n, i) => [n, i]));
    const grouped = !!cat && Array.isArray(cat.groups) && cat.groups.length > 0;
    const meta = name => getMeta(cat, name);
    const seasonOk = name => o.season === 'all' || meta(name).s === '通年' || meta(name).s === o.season;

    const defs = grouped
      ? cat.groups.map(g => ({ id: g.id, name: g.name })).concat([{ id: null, name: '未分類' }])
      : [{ id: '', name: '' }];
    const known = new Set(grouped ? cat.groups.map(g => g.id) : []);
    const groupOf = name => (!grouped ? '' : known.has(meta(name).g) ? meta(name).g : null);
    const orphans = Array.from(new Set(Array.from(counts.keys()).filter(n => !order.has(n))));

    const groups = defs.map(def => {
      const names = items.filter(n => groupOf(n) === def.id);
      const orphanNames = def.id === (grouped ? null : '') ? orphans : [];
      const active = names.filter(n => !meta(n).r);
      const rows = names
        .filter(n => !meta(n).r || (counts.get(n) || 0) > 0)
        .map(n => ({ name: n, orphan: false }))
        .concat(orphanNames.filter(n => (counts.get(n) || 0) > 0).map(n => ({ name: n, orphan: true })))
        .map(r => {
          const m = r.orphan ? DEFAULT_META : meta(r.name);
          const count = counts.get(r.name) || 0;
          const q = r.orphan ? 1 : m.q;
          return { name: r.name, count, q, retired: r.orphan ? false : !!m.r, orphan: r.orphan, last: lastMap.get(r.name) || '', perPiece: Math.round(count / q * 10) / 10 };
        });
      rows.sort((a, b) => (b.count - a.count) || ((order.has(a.name) ? order.get(a.name) : 1e9) - (order.has(b.name) ? order.get(b.name) : 1e9)));
      const target = active.filter(n => !meta(n).z).filter(seasonOk); // 「提案に出さない」服は、バリエーションの母数・提案から外す
      const used = target.filter(n => (counts.get(n) || 0) > 0).length;
      const tips = [];
      target.forEach(n => {
        const last = lastMap.get(n);
        if (!last) tips.push({ name: n, kind: 'unused', days: null });
        else {
          const d = daysBetween(last, o.today);
          if (d >= o.idleDays) tips.push({ name: n, kind: 'idle', days: d });
        }
      });
      tips.sort((a, b) => (a.kind === b.kind ? (b.days || 0) - (a.days || 0) : a.kind === 'unused' ? -1 : 1));
      return {
        id: def.id, name: def.name,
        activeCount: active.length,
        pieces: active.reduce((s, n) => s + meta(n).q, 0),
        wears: rows.reduce((s, r) => s + r.count, 0),
        items: rows,
        variety: { used, total: target.length, pct: target.length ? Math.round(used / target.length * 100) : 0 },
        tips,
        _empty: !names.length && !rows.length
      };
    }).filter(g => !g._empty).map(g => { delete g._empty; return g; });
    return { period: o.period, range, groups };
  }

  /* ---------- 手放し候補 ---------- */

  // 服の管理の「手放し候補」：一定期間（minDays）以上着ていない服を、着ていない期間が長い順に返す。cat・logs は書き換えない。
  //   opts: { today, season: '夏'|'冬'|'all'（今の季節の見方）, minDays: 60, allSeasons: false }
  //   ・対象は現役の服。「出さない」服（残すと決めた服）と手放した服は出さない。
  //     allSeasons が false のときは、今の季節（と通年）の服だけ（冬に夏の服を「着ていない」と言わないため）
  //   ・着ていない期間は、最後に着た日から today まで。一度も着ていない服は、そのカテゴリの記録の最初の日から today まで
  //     （記録を始めたばかりの頃に、全部が候補にならないように）。記録が1件も無いカテゴリは判断できないので空
  //   ・today より後の日の記録は使わない
  //   ・同じ期間なら、一度も着ていない服が先、次に一覧の並び順
  // 戻り値: { firstLog, rows: [{ name, idleDays, never, last, count, q, g, t, s, b }] }
  function discardCandidates(cat, logs, opts) {
    const o = Object.assign({ today: '', season: 'all', minDays: 60, allSeasons: false }, opts);
    const items = cat && Array.isArray(cat.items) ? cat.items : [];
    const lastSeen = new Map(), counts = new Map();
    let firstLog = '';
    Object.keys(logs && typeof logs === 'object' ? logs : {}).forEach(date => {
      if (date > o.today) return;
      const day = logs[date];
      const entry = day && typeof day === 'object' ? day[cat && cat.id] : null;
      if (!entry) return;
      if (!firstLog || date < firstLog) firstLog = date;
      entryValues(entry).forEach(n => {
        counts.set(n, (counts.get(n) || 0) + 1);
        if (!lastSeen.has(n) || lastSeen.get(n) < date) lastSeen.set(n, date);
      });
    });
    if (!firstLog) return { firstLog: '', rows: [] };
    const seasonOk = m => o.allSeasons || o.season === 'all' || m.s === '通年' || m.s === o.season;
    const rows = [];
    items.forEach((name, order) => {
      const m = getMeta(cat, name);
      if (m.r || m.z || !seasonOk(m)) return;
      const last = lastSeen.get(name) || '';
      const idleDays = daysBetween(last || firstLog, o.today);
      if (idleDays < o.minDays) return;
      rows.push({ name, order, idleDays, never: !last, last, count: counts.get(name) || 0, q: m.q, g: m.g, t: m.t, s: m.s, b: m.b == null ? null : m.b });
    });
    rows.sort((a, b) => (b.idleDays - a.idleDays) || (a.never === b.never ? 0 : a.never ? -1 : 1) || a.order - b.order);
    rows.forEach(r => { delete r.order; });
    return { firstLog, rows };
  }

  /* ---------- ホームのカレンダー ---------- */

  // 月の配置。週は日曜はじまりで、各週は7マス（月の前後の空きは null）。
  //   マス: { date: 'YYYY-MM-DD', day, today, future }。ym は 'YYYY-MM'、todayStr は今日の日付。
  function monthCells(ym, todayStr) {
    const [y, m] = String(ym).split('-').map(Number);
    const firstDow = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
    const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= days; d++) {
      const date = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ date, day: d, today: date === todayStr, future: date > todayStr });
    }
    while (cells.length % 7) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }

  // 1件の記録の表示（選んだ服・カロリー・金額・時間・距離・歩数・体重・体脂肪を「 · 」でつなぐ。何も無ければメモ、それも無ければ「記録あり」）。
  function entryText(e) {
    if (!e || typeof e !== 'object') return '';
    const vs = entryValues(e);
    const parts = [];
    if (vs.length) parts.push(vs.join(', '));
    if (e.kcal) parts.push(`${e.kcal}kcal`);
    if (e.yen) parts.push(`¥${Number(e.yen).toLocaleString('ja-JP')}`);
    if (e.min) parts.push(`${e.min}分`);
    if (e.km) parts.push(`${e.km}km`);
    if (e.steps) parts.push(`${Number(e.steps).toLocaleString('ja-JP')}歩`);
    if (e.wt) parts.push(`${e.wt}kg`);
    if (e.fat) parts.push(`${e.fat}%`);
    if (parts.length) return parts.join(' · ');
    return typeof e.note === 'string' && e.note ? e.note : '記録あり';
  }

  // その日の記録を、カテゴリの並び順で返す（カテゴリが無い記録・空の記録は除く）。state は書き換えない。
  function dayEntries(state, date) {
    const cats = state && Array.isArray(state.cats) ? state.cats : [];
    const day = state && state.logs && typeof state.logs === 'object' ? state.logs[date] : null;
    if (!day || typeof day !== 'object') return [];
    return cats
      .filter(c => c && day[c.id])
      .map(c => ({ catId: c.id, name: c.name, icon: c.icon || '📝', text: entryText(day[c.id]) }));
  }

  /* ---------- 元に戻す（操作前の状態を保存） ---------- */

  // 操作の直前の状態をスタックに積む。古いものから捨てて max 件まで保つ。新しい配列を返す。
  function pushSnapshot(stack, state, label, now, max) {
    const limit = max == null ? 5 : max;
    const next = (Array.isArray(stack) ? stack : []).concat([{ ts: now == null ? Date.now() : now, label: label || '', json: JSON.stringify(state) }]);
    return next.slice(-limit);
  }

  // 直前の状態を取り出す。無ければ null。
  function popSnapshot(stack) {
    if (!Array.isArray(stack) || !stack.length) return null;
    const last = stack[stack.length - 1];
    return { state: JSON.parse(last.json), label: last.label, ts: last.ts, stack: stack.slice(0, -1) };
  }

  /* ---------- 取り込み・起動時の修復 ---------- */

  // cat.meta の不正な値を直す（取り込んだファイルの破損への備え）。直した件数を返す。
  function repairMeta(state) {
    let fixed = 0;
    if (!state || !Array.isArray(state.cats)) return fixed;
    state.cats.forEach(cat => {
      if (!cat || typeof cat !== 'object') return;
      fixed += repairBrands(cat);
      if (cat.meta == null) return;
      // meta そのものが配列・オブジェクト以外なら、保存できる空のオブジェクトに直す
      if (typeof cat.meta !== 'object' || Array.isArray(cat.meta)) { cat.meta = {}; fixed++; return; }
      const items = Array.isArray(cat.items) ? cat.items : [];
      const groupIds = new Set((Array.isArray(cat.groups) ? cat.groups : []).map(g => g.id));
      const brandIds = new Set((Array.isArray(cat.brands) ? cat.brands : []).map(b => b.id));
      Object.keys(cat.meta).forEach(name => {
        if (!items.includes(name)) { delete cat.meta[name]; fixed++; return; }
        const m = cat.meta[name];
        // 配列は typeof が 'object' だが、g/t/s/q/r を持たせても JSON に保存されない。通常のオブジェクトに置き換える
        if (!m || typeof m !== 'object' || Array.isArray(m)) { setOwn(cat.meta, name, Object.assign({}, DEFAULT_META)); fixed++; return; }
        let touched = false;
        if (m.g != null && !groupIds.has(m.g)) { m.g = null; touched = true; }
        if (m.g == null && m.g !== null) { m.g = null; touched = true; }
        const typeList = m.g != null ? typesOf(cat, m.g) : [];
        if (typeof m.t !== 'string' || (m.t !== '' && !typeList.includes(m.t))) { m.t = ''; touched = true; }
        if (!SEASONS.includes(m.s)) { m.s = '通年'; touched = true; }
        if (!Number.isInteger(m.q) || m.q < 1 || m.q > MAX_QTY) { m.q = 1; touched = true; }
        if (typeof m.r !== 'boolean') { m.r = false; touched = true; }
        if ('b' in m && (m.b == null || !brandIds.has(m.b))) { delete m.b; touched = true; } // 存在しないブランドは外す
        if ('z' in m && m.z !== true) { delete m.z; touched = true; } // 「提案に出さない」は、trueのときだけ持つ
        if (touched) fixed++;
      });
    });
    return fixed;
  }


  /* ------------------------------------------------------------------
   * 持ち物リスト（忘れ物を防ぐ、出発前のチェックリスト）
   *
   * state.packing = { lists: [ { id, name, icon, items: [ { id, name, checked, checkedAt? } ] } ] }
   *   ・lists はシーン別のリスト（毎日・仕事・ジム・旅行など）。items は持ち物。
   *   ・checked はチェック済みか。checkedAt は、その項目を**チェックした時刻**（ms。チェック済みのときだけ持つ）。
   *     前の日のチェックが残ったまま「全部OK」に見えるのを防ぐため、項目ごとに「いつの確認か」を持つ
   *     （リスト全体で1つの時刻にすると、別の項目を操作しただけで、ほかの古いチェックまで新しく見えてしまう）。
   *   ・「今の形に足すだけ」のフィールド（state.packing が無い旧データはそのまま動く）。
   * ---------------------------------------------------------------- */

  const PACKING_MAX_LISTS = 30;
  const PACKING_MAX_ITEMS = 200;
  const PACKING_MAX_NAME = 40;

  // 「よく使うリストから作る」の雛形。
  const PACKING_PRESETS = [
    { key: 'daily', name: '毎日', icon: '🎒', items: ['財布', '鍵', 'スマホ', 'イヤホン', 'ハンカチ・ティッシュ', 'マスク'] },
    { key: 'outing', name: 'お出かけ', icon: '🚶', items: ['財布', 'スマホ', '鍵', 'モバイルバッテリー', 'ハンカチ・ティッシュ', '飲み物', 'エコバッグ', '折りたたみ傘'] },
    { key: 'work',  name: '仕事', icon: '💼', items: ['社員証', 'PC', '充電器', 'モバイルバッテリー', '名刺', '筆記用具'] },
    { key: 'gym',   name: 'ジム', icon: '🏋️', items: ['ウェア', 'シューズ', 'タオル', '飲み物', '会員証'] },
    { key: 'trip',  name: '旅行', icon: '🧳', items: ['財布', 'スマホ・充電器', '身分証', '着替え', '洗面用具', '常備薬', '傘'] }
  ];

  function ensurePacking(state) {
    if (!state || typeof state !== 'object') return { lists: [] };
    if (!state.packing || typeof state.packing !== 'object' || Array.isArray(state.packing)) state.packing = { lists: [] };
    if (!Array.isArray(state.packing.lists)) state.packing.lists = [];
    return state.packing;
  }

  function findPackingList(state, listId) {
    const lists = state && state.packing && Array.isArray(state.packing.lists) ? state.packing.lists : [];
    return lists.find(l => l && l.id === listId) || null;
  }

  function cleanPackingName(name) {
    return String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, PACKING_MAX_NAME);
  }

  // 同じ時刻に続けて作っても重ならないIDを作る（lists・items のどちらでも使う）。
  function newPackingId(prefix, taken, now) {
    let n = Number.isFinite(now) ? now : Date.now();
    let id = prefix + n.toString(36);
    while (taken.has(id)) { n++; id = prefix + n.toString(36); }
    return id;
  }

  function packingItemIds(state) {
    const ids = new Set();
    ensurePacking(state).lists.forEach(l => (l.items || []).forEach(i => ids.add(i.id)));
    return ids;
  }

  // リストを足す。preset（PACKING_PRESETS の key）を渡すと、その持ち物を最初から入れる。
  // 同じ名前（全角半角・大文字小文字の違いのみを含む）のリストは作らない。
  function addPackingList(state, name, presetKey, now) {
    const pk = ensurePacking(state);
    const preset = presetKey ? PACKING_PRESETS.find(p => p.key === presetKey) : null;
    const nm = cleanPackingName(name != null && name !== '' ? name : (preset ? preset.name : ''));
    if (!nm) return { ok: false, reason: 'empty' };
    if (pk.lists.length >= PACKING_MAX_LISTS) return { ok: false, reason: 'limit' };
    if (pk.lists.some(l => normalizeName(l.name) === normalizeName(nm))) return { ok: false, reason: 'exists' };
    const t = Number.isFinite(now) ? now : Date.now();
    const ids = new Set(pk.lists.map(l => l.id));
    const id = newPackingId('p', ids, t);
    const taken = packingItemIds(state);
    const items = (preset ? preset.items : []).map((n, i) => {
      const iid = newPackingId('i', taken, t + i);
      taken.add(iid);
      return { id: iid, name: n, checked: false };
    });
    pk.lists.push({ id, name: nm, icon: preset ? preset.icon : '🎒', items });
    return { ok: true, id };
  }

  function renamePackingList(state, listId, name) {
    const list = findPackingList(state, listId);
    if (!list) return { ok: false, reason: 'missing' };
    const nm = cleanPackingName(name);
    if (!nm) return { ok: false, reason: 'empty' };
    if (ensurePacking(state).lists.some(l => l !== list && normalizeName(l.name) === normalizeName(nm))) return { ok: false, reason: 'exists' };
    list.name = nm;
    return { ok: true };
  }

  function deletePackingList(state, listId) {
    const pk = ensurePacking(state);
    const n = pk.lists.length;
    pk.lists = pk.lists.filter(l => l.id !== listId);
    return pk.lists.length !== n;
  }

  // 持ち物を足す。同じ名前（全角半角・大文字小文字の違いのみを含む）はリスト内で重ねない。
  function addPackingItem(state, listId, name, now) {
    const list = findPackingList(state, listId);
    if (!list) return { ok: false, reason: 'missing' };
    const nm = cleanPackingName(name);
    if (!nm) return { ok: false, reason: 'empty' };
    if (list.items.length >= PACKING_MAX_ITEMS) return { ok: false, reason: 'limit' };
    if (list.items.some(i => normalizeName(i.name) === normalizeName(nm))) return { ok: false, reason: 'exists' };
    const id = newPackingId('i', packingItemIds(state), now);
    list.items.push({ id, name: nm, checked: false });
    return { ok: true, id };
  }

  function renamePackingItem(state, listId, itemId, name) {
    const list = findPackingList(state, listId);
    const item = list && list.items.find(i => i.id === itemId);
    if (!item) return { ok: false, reason: 'missing' };
    const nm = cleanPackingName(name);
    if (!nm) return { ok: false, reason: 'empty' };
    if (list.items.some(i => i !== item && normalizeName(i.name) === normalizeName(nm))) return { ok: false, reason: 'exists' };
    item.name = nm;
    return { ok: true };
  }

  function deletePackingItem(state, listId, itemId) {
    const list = findPackingList(state, listId);
    if (!list) return false;
    const n = list.items.length;
    list.items = list.items.filter(i => i.id !== itemId);
    return list.items.length !== n;
  }

  // 持ち物を1つ上／下へ動かす（dir は -1 か 1）。端では何もしない。
  function movePackingItem(state, listId, itemId, dir) {
    const list = findPackingList(state, listId);
    if (!list) return false;
    const i = list.items.findIndex(x => x.id === itemId);
    const j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.items.length) return false;
    const tmp = list.items[i]; list.items[i] = list.items[j]; list.items[j] = tmp;
    return true;
  }

  // 端末のローカル日付 'YYYY-MM-DD'（ms から）。
  function localDay(ms) {
    const d = new Date(ms);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  // 前の日までのチェックか。チェック済みで、チェックした日が今日より前（時刻が無い・壊れているときも、安全側で「古い」）。
  function packingItemStale(item, todayStr) {
    if (!item || !item.checked) return false;
    if (!Number.isFinite(item.checkedAt)) return true;
    return localDay(item.checkedAt) < todayStr;
  }

  // チェックを付ける／外す。付けた時刻を、その項目の checkedAt に残す（ほかの項目には触れない）。
  // 前の日のチェックが残っている項目をタップしたときは、外さずに「今日確認した」に更新する
  // （外してもう一度付ける、という2回の操作を要らなくする。外したいときは「リセット」）。
  function togglePackingItem(state, listId, itemId, now) {
    const list = findPackingList(state, listId);
    const item = list && list.items.find(i => i.id === itemId);
    if (!item) return false;
    const t = Number.isFinite(now) ? now : Date.now();
    if (item.checked && !packingItemStale(item, localDay(t))) {
      item.checked = false;
      delete item.checkedAt;
    } else {
      item.checked = true;
      item.checkedAt = t;
    }
    return true;
  }

  // 次の出発に向けて、チェックを全部外す。
  function resetPackingChecks(state, listId) {
    const list = findPackingList(state, listId);
    if (!list) return false;
    list.items.forEach(i => { i.checked = false; delete i.checkedAt; });
    return true;
  }

  // 進み具合。remaining は、まだチェックしていない持ち物の名前（リストの順）。
  // done は「持ち物があり、全部チェック済み」のとき（空のリストは done にしない）。
  function packingProgress(list) {
    const items = list && Array.isArray(list.items) ? list.items : [];
    const remaining = items.filter(i => !i.checked).map(i => i.name);
    const checked = items.length - remaining.length;
    return { total: items.length, checked, remaining, done: items.length > 0 && remaining.length === 0 };
  }

  // 前の日までのチェックが残っているか。残っていれば、いちばん古いチェックから今日まで何日か（残っていなければ 0）。
  // 昨日のチェックのまま「全部OK」に見えて、今日の忘れ物につながるのを防ぐための目印。
  // 項目ごとの checkedAt で判定する（1項目を操作しても、ほかの古いチェックは古いまま）。
  // todayStr は 'YYYY-MM-DD'（端末の日付）。
  function packingStaleDays(list, todayStr) {
    const items = list && Array.isArray(list.items) ? list.items : [];
    let days = 0;
    items.forEach(i => {
      if (!packingItemStale(i, todayStr)) return;
      const d = Number.isFinite(i.checkedAt)
        ? Math.max(1, Math.round((new Date(todayStr + 'T00:00:00') - new Date(localDay(i.checkedAt) + 'T00:00:00')) / 86400000))
        : 1;
      if (d > days) days = d;
    });
    return days;
  }

  // 読み込み時・取り込み時の修復。壊れた形を直し、直した件数を返す（直したときだけ保存し直す）。
  function repairPacking(state) {
    if (!state || typeof state !== 'object' || !('packing' in state)) return 0;
    let fixed = 0;
    if (!state.packing || typeof state.packing !== 'object' || Array.isArray(state.packing)) { state.packing = { lists: [] }; return 1; }
    if (!Array.isArray(state.packing.lists)) { state.packing.lists = []; fixed++; }
    const listIds = new Set();
    const itemIds = new Set();
    const lists = [];
    state.packing.lists.forEach(l => {
      if (!l || typeof l !== 'object' || Array.isArray(l)) { fixed++; return; }
      const name = cleanPackingName(l.name);
      if (!name) { fixed++; return; }
      if (name !== l.name) { l.name = name; fixed++; }
      if (typeof l.id !== 'string' || !l.id || listIds.has(l.id)) { l.id = newPackingId('p', listIds, Date.now()); fixed++; }
      listIds.add(l.id);
      if (typeof l.icon !== 'string' || !l.icon) { l.icon = '🎒'; fixed++; }
      if (!Array.isArray(l.items)) { l.items = []; fixed++; }
      const items = [];
      l.items.forEach(it => {
        if (!it || typeof it !== 'object' || Array.isArray(it)) { fixed++; return; }
        const nm = cleanPackingName(it.name);
        if (!nm) { fixed++; return; }
        if (nm !== it.name) { it.name = nm; fixed++; }
        if (typeof it.id !== 'string' || !it.id || itemIds.has(it.id)) { it.id = newPackingId('i', itemIds, Date.now()); fixed++; }
        itemIds.add(it.id);
        if (typeof it.checked !== 'boolean') { it.checked = false; fixed++; }
        if ('checkedAt' in it && (!it.checked || !Number.isFinite(it.checkedAt))) { delete it.checkedAt; fixed++; } // チェック済みのときだけ持つ（無い・壊れていれば、画面では古いチェック扱い）
        items.push(it);
      });
      if (items.length !== l.items.length || items.some((it, i) => it !== l.items[i])) l.items = items;
      if ('checkedAt' in l) { delete l.checkedAt; fixed++; } // 以前の試作でリスト単位に持っていた時刻（今は項目ごと）
      lists.push(l);
    });
    state.packing.lists = lists;
    return fixed;
  }

  return {
    VERSION,
    // 記録の重複排除
    dedupeValues, mergeSelection, freePrefill, repairLogs,
    // 服の管理
    SEASONS, PRESET_GROUPS, PRESET_TYPES,
    normalizeName, guessItem, getMeta, startGrouping, addGroup, addType,
    setMeta, bulkSetMeta, suggestMeta, applyMeta,
    renameItem, mergeItems, previewMerge, addItem, deleteItem, isItemUsed,
    visibleItems, activeItems, wardrobeRows, wardrobeCategories, defaultSeasonView, pickerSections,
    // ブランド
    BRAND_DICTIONARY, brandText, brandLabel, findBrand, addBrand, updateBrand, deleteBrand, brandCounts,
    matchBrandForName, suggestBrands, applyBrands,
    // 期間別の集計
    shiftDate, periodRange, periodLabel, countUsage, lastUsed, hasLogs, fashionStats, discardCandidates,
    // ホームのカレンダー
    monthCells, entryText, dayEntries,
    // 平らな選択一覧の並び替え
    sortModes, defaultSortMode, sortItems,
    // ブランドでの絞り込み
    brandMatch, brandOptions,
    // 元に戻す・修復
    pushSnapshot, popSnapshot, repairMeta,
    // 持ち物リスト
    PACKING_PRESETS, ensurePacking, findPackingList, addPackingList, renamePackingList, deletePackingList,
    addPackingItem, renamePackingItem, deletePackingItem, movePackingItem, togglePackingItem, resetPackingChecks,
    packingProgress, packingItemStale, packingStaleDays, repairPacking
  };
});
