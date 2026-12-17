# Compatibility Matrix Logic Documentation

## Overview

This document describes the compatibility checking logic implemented in `/src/features/available-area/compatibilityMatrix.js`. It handles how different types of actions (base actions and supplements) are checked for compatibility when calculating available land areas.

## Bug Fix Context

**Issue:** Supplement available area was incorrectly calculated when an existing action was compatible with the base action but incompatible with the supplement.

**Example:**

- Parcel has CAGF1 on 23.5019 ha of grassland
- User wants to apply CLIG3_26 (base action) on the same 23.5019 ha
- User wants to apply GRH7_26 (supplement to CLIG3_26)
- **Compatibility:** CAGF1 ✓ CLIG3_26 (compatible), but CAGF1 ✗ GRH7_26 (incompatible)
- **Bug:** System returned GRH7_26 available area = 0.2251 ha (Woodland + Rivers only)
- **Fix:** System now correctly returns GRH7_26 available area = 23.5019 ha

**Root Cause:** The compatibility check was using supplement's direct compatibility instead of inheriting base action's compatibility.

---

## Compatibility Matrix Entry Types

| Type       | Direction               | Meaning                                           | Example            |
| ---------- | ----------------------- | ------------------------------------------------- | ------------------ |
| **BASECO** | Base ↔ Base             | Two base actions are compatible at land use level | CLIG3_26 ↔ CAGF1   |
| **SUPBAS** | Base → Supplement       | First action is the base for the second           | CLIG3_26 → GRH7_26 |
| **SUPCO**  | Supplement ↔ Supplement | Two supplements can stack on same area            | GRH7_26 ↔ GRH8_26  |

---

## Case Analysis Table

| #   | Case             | Input Actions            | Action 1     | Action 2     | Replacement         | Matrix Check       | Direction     | Compat Type |
| --- | ---------------- | ------------------------ | ------------ | ------------ | ------------------- | ------------------ | ------------- | ----------- |
| 1   | **SUP vs BASE**  | (Supplement, Base)       | action1=SUP  | action2=BASE | action1 → BASE(SUP) | BASE(SUP) vs BASE  | Bidirectional | BASECO      |
| 2   | **BASE vs SUP**  | (Base, Supplement)       | action1=BASE | action2=SUP  | action2 → BASE(SUP) | BASE vs BASE(SUP)  | Bidirectional | BASECO      |
| 3   | **SUP vs SUP**   | (Supplement, Supplement) | action1=SUP  | action2=SUP  | None                | SUP vs SUP as-is   | Bidirectional | SUPCO       |
| 4   | **BASE vs BASE** | (Base, Base)             | action1=BASE | action2=BASE | None                | BASE vs BASE as-is | Bidirectional | BASECO      |

---

## Key Rules

| Scenario                          | Behavior                                | Why                                                                                                         |
| --------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Own Base Relationship**         | Always return `true` (can overlap)      | Supplements can always sit on their own base (SUPBAS)                                                       |
| **Code Replacement**              | Cases 1 and 2 (a supplement and a base) | Supplements inherit base action's compatibility with other bases, whichever order the two are given in      |
| **Bidirectional Check**           | All cases check both directions         | Matrix entries can be in either direction                                                                   |
| **Several Bases**                 | The supplement's first base is used     | Every supplement enabled today has a single base; one with several would need the base it is applied for on |
| **No Replacement in Other Cases** | Cases 3, 4 check as-is                  | Sup-to-sup and base-to-base relationships are checked directly                                              |

---

## Code Logic Flow

### Decision Tree

```
START: Check compatibility between action1 and action2

├─ action1 is SUPPLEMENT and action2 is BASE?
│  └─ YES: CASE 1 (SUP vs BASE)
│     ├─ Is action2 the base of action1?
│     │  ├─ YES: return true (own base can overlap)
│     │  └─ NO: Replace action1 with its base
│     │        Check BASE(action1) vs action2 (BASECO)
│     └─ END
│
├─ action1 is BASE and action2 is SUPPLEMENT?
│  └─ YES: CASE 2 (BASE vs SUP)
│     ├─ Is action1 the base of action2?
│     │  ├─ YES: return true (own base can overlap)
│     │  └─ NO: Replace action2 with its base
│     │        Check action1 vs BASE(action2) (BASECO)
│     └─ END
│
├─ action1 is SUPPLEMENT and action2 is SUPPLEMENT?
│  └─ YES: CASE 3 (SUP vs SUP)
│     ├─ Check SUP vs SUP directly in matrix (SUPCO)
│     └─ END
│
└─ action1 is BASE and action2 is BASE?
   └─ YES: CASE 4 (BASE vs BASE)
      ├─ Check BASE vs BASE directly in matrix (BASECO)
      └─ END
```

## Example Scenarios

### Scenario 1: GRH7_26 vs CAGF1

**Setup:**

```
GRH7_26 is a supplement of CLIG3_26
CLIG3_26 ✓ CAGF1 (compatible via BASECO)
GRH7_26 ✗ CAGF1 (incompatible - no BASECO entry)
```

**Check:** `compatibilityCheckFn('GRH7_26', 'CAGF1')`

**Flow:**

1. Identify: action1=GRH7_26 (supplement), action2=CAGF1 (base)
2. This is CASE 1 (SUP vs BASE)
3. CAGF1 is NOT the base of GRH7_26
4. Replace: GRH7_26 → CLIG3_26 (its base)
5. Check: CLIG3_26 vs CAGF1 in matrix → **BASECO entry found**
6. **Result:** `true` (compatible)

**Availability Impact:**

- GRH7_26 can now use the 23.5019 ha grassland where CAGF1 is
- Available area = 23.5019 ha ✓ (not 0.2251 ha ✗)

---

### Scenario 2: GRH7_26 vs GRH8_26

**Setup:**

```
GRH7_26 and GRH8_26 are both supplements of CLIG3_26
No SUPCO entry between them (cannot stack)
```

**Check:** `compatibilityCheckFn('GRH7_26', 'GRH8_26')`

**Flow:**

1. Identify: action1=GRH7_26 (supplement), action2=GRH8_26 (supplement)
2. This is CASE 3 (SUP vs SUP)
3. Check: GRH7_26 vs GRH8_26 in matrix → No SUPCO entry
4. **Result:** `false` (incompatible)

**Availability Impact:**

- If GRH7_26 uses 6 ha of base action's 10 ha
- GRH8_26 can only use remaining 4 ha (they don't stack)

---

### Scenario 3: CLIG3_26 vs GRH7_26

**Setup:**

```
CLIG3_26 is base action
GRH7_26 is its supplement
```

**Check:** `compatibilityCheckFn('CLIG3_26', 'GRH7_26')`

**Flow:**

1. Identify: action1=CLIG3_26 (base), action2=GRH7_26 (supplement)
2. This is CASE 2 (BASE vs SUP)
3. CLIG3_26 IS the base of GRH7_26
4. **Result:** `true` (own base relationship - SUPBAS)

**Availability Impact:**

- Base and supplement can always overlap on the same area

---

## Testing

**Test File:** `src/features/available-area/compatibilityMatrix.test.js`

**Test Coverage:**

- ✅ Supplement vs Base compatibility checking
- ✅ Base vs Supplement compatibility checking
- ✅ Supplement vs Supplement stacking rules
- ✅ Base vs Base compatibility rules
- ✅ Own base relationship handling
- ✅ Bidirectional matrix lookups
