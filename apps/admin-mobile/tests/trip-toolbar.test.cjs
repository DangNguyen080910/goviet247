const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const dates = {};
new Function("exports", ts.transpileModule(read("utils/tripFilterDates.ts"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText)(dates);

test("Vietnam calendar presets cross month, year and leap day correctly", () => {
  const today = "2026-12-31";
  assert.deepEqual(dates.dateRange(today, "today"), {dateFrom: today, dateTo: today});
  assert.deepEqual(dates.dateRange(today, "tomorrow"), {dateFrom: "2027-01-01", dateTo: "2027-01-01"});
  assert.deepEqual(dates.dateRange(today, "week"), {dateFrom: today, dateTo: "2027-01-06"});
  assert.equal(dates.dateRange("2028-02-28", "tomorrow").dateFrom, "2028-02-29");
});

test("custom ranges accept Vietnamese and ISO dates, allow open bounds, reject invalid or reversed ranges", () => {
  assert.deepEqual(dates.parseDateRange("01/02/2027", "2027-02-14"), {dateFrom:"2027-02-01",dateTo:"2027-02-14"});
  assert.deepEqual(dates.parseDateRange("", "01/01/2027"), {dateFrom:"",dateTo:"2027-01-01"});
  assert.equal(dates.parseDateRange("29/02/2027", ""), null);
  assert.equal(dates.parseDateRange("02/01/2027", "01/01/2027"), null);
  assert.equal(dates.displayDate("2027-01-02"), "02/01/2027");
});

for (const screen of ["assigned-trips","pending-trips","unassigned-trips"]) {
  test(screen+" scrolls controls with the list without remounting on search", () => {
    const source = read("app/"+screen+".tsx");
    assert.match(source, /<TripHeader[\s\S]*<FlatList[\s\S]*ListHeaderComponent=\{<TripToolbar/);
    assert.doesNotMatch(source, /key=\{pager\.key\}/);
    assert.match(source, /maintainVisibleContentPosition/);
    assert.ok(read("app/_layout.tsx").includes('"/'+screen+'"'));
  });
}

test("filter dialog cancels edits, validates ranges and changes only the selected dates", () => {
  const state = [];
  let index;
  const jsx = (type, props) => ({type, ...props});
  const modules = {
    react: {
      createContext: () => ({}),
      useState: initial => {
        const i = index++;
        if (i >= state.length) state.push(initial);
        return [state[i], next => {state[i] = next;}];
      },
    },
    "react/jsx-runtime": {jsx, jsxs:jsx},
    "react-native": {Keyboard:{dismiss(){}}, Platform:{OS:"ios"}, StyleSheet:{create:x=>x}},
    "../services/adminCommissionApi": {vietnamToday:()=>"2027-01-02"},
    "../utils/tripFilterDates": dates,
    "../../api/src/shared/tripListSort.js": {TRIP_SORT_OPTIONS:[]},
  };
  const out = {};
  const code = ts.transpileModule(read("components/AdminTripToolbar.tsx"), {
    fileName:"AdminTripToolbar.tsx",
    compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020, jsx:ts.JsxEmit.ReactJSX},
  }).outputText;
  new Function("require","exports",code)(key=>modules[key] || {},out);
  const pager = {dates:{dateFrom:"",dateTo:""},sort:"updated:desc",setDates(value){pager.dates=value;}};
  const render = () => {
    index = 0;
    const nodes = [];
    function visit(item) {
      if (Array.isArray(item)) return item.forEach(visit);
      if (!item || item.visible === false || typeof item !== "object") return;
      nodes.push(item);
      visit(item.children);
    }
    visit(out.TripToolbar({pager,search:"",onSearch(){}}));
    return nodes;
  };
  const tap = text => render().find(n=>n.onPress && n.children?.children === text).onPress();
  const field = label => render().find(n=>n.accessibilityLabel===label);
  tap("Hôm nay");
  tap("Bộ lọc");
  field("Từ ngày").onChangeText("03/01/2027");
  tap("Áp dụng");
  assert.ok(field("Từ ngày"));
  tap("Hủy");
  assert.equal(field("Từ ngày"),undefined);
  tap("Bộ lọc");
  assert.equal(field("Từ ngày").value,"02/01/2027");
  tap("Ngày mai");
  assert.equal(pager.dates.dateFrom,"2027-01-03");
  tap("Bộ lọc");
  tap("7 ngày tới");
  assert.equal(pager.dates.dateTo,"2027-01-08");
  tap("Bộ lọc");
  tap("Xóa lọc");
  assert.deepEqual(pager.dates,{dateFrom:"",dateTo:""});
  assert.equal(pager.sort,"updated:desc");
});
