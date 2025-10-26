/**
 * Unit tests for the natural-language parser
 * Run with: node parser.test.js
 */

const {
    parseMemoryInput,
    validateMemory,
    findPreposition,
    extractNameAndRole,
    extractAnchor
} = require('../frontend/js/parser.js');

// Simple test framework
let testsPassed = 0;
let testsFailed = 0;

function assertEquals(actual, expected, message) {
    const actualStr = JSON.stringify(actual);
    const expectedStr = JSON.stringify(expected);

    if (actualStr === expectedStr) {
        console.log(`✓ PASS: ${message}`);
        testsPassed++;
    } else {
        console.log(`✗ FAIL: ${message}`);
        console.log(`  Expected: ${expectedStr}`);
        console.log(`  Actual:   ${actualStr}`);
        testsFailed++;
    }
}

function assertTrue(condition, message) {
    if (condition) {
        console.log(`✓ PASS: ${message}`);
        testsPassed++;
    } else {
        console.log(`✗ FAIL: ${message}`);
        testsFailed++;
    }
}

console.log('Running parser tests...\n');

// Test 1: Basic "at" pattern
console.log('Test 1: Basic "at" pattern');
const result1 = parseMemoryInput('Remember Jennifer, bus driver, at Yakima Memorial, send thank you');
assertEquals(result1.name, 'Jennifer', 'Name should be Jennifer');
assertEquals(result1.role, 'bus driver', 'Role should be bus driver');
assertEquals(result1.anchor_type, 'place', 'Anchor type should be place');
assertEquals(result1.anchor_value, 'Yakima Memorial', 'Anchor value should be Yakima Memorial');
assertEquals(result1.note, 'send thank you', 'Note should be send thank you');

// Test 2: "from" pattern with organization
console.log('\nTest 2: "from" pattern with organization');
const result2 = parseMemoryInput('Remember John, security guard, from Acme Corp');
assertEquals(result2.name, 'John', 'Name should be John');
assertEquals(result2.role, 'security guard', 'Role should be security guard');
assertEquals(result2.anchor_type, 'organization', 'Anchor type should be organization');
assertEquals(result2.anchor_value, 'Acme Corp', 'Anchor value should be Acme Corp');

// Test 3: "from" pattern with city
console.log('\nTest 3: "from" pattern with city');
const result3 = parseMemoryInput('Remember Maria from Seattle city');
assertEquals(result3.name, 'Maria', 'Name should be Maria');
assertEquals(result3.anchor_type, 'place', 'Anchor type should be place for city');
assertEquals(result3.anchor_value, 'Seattle city', 'Anchor value should be Seattle city');

// Test 4: "in" pattern
console.log('\nTest 4: "in" pattern');
const result4 = parseMemoryInput('Remember Sarah, teacher, in book club');
assertEquals(result4.name, 'Sarah', 'Name should be Sarah');
assertEquals(result4.role, 'teacher', 'Role should be teacher');
assertEquals(result4.anchor_type, 'group', 'Anchor type should be group');
assertEquals(result4.anchor_value, 'book club', 'Anchor value should be book club');

// Test 5: Relation keyword without preposition
console.log('\nTest 5: Relation keyword without preposition');
const result5 = parseMemoryInput('Remember Tom, neighbor');
assertEquals(result5.name, 'Tom', 'Name should be Tom');
assertEquals(result5.anchor_type, 'relation', 'Anchor type should be relation');
assertTrue(result5.anchor_value.includes('neighbor'), 'Anchor value should include neighbor');

// Test 6: Multiple names with "and"
console.log('\nTest 6: Multiple names with "and"');
const result6 = parseMemoryInput('Remember Aaron and Eva, parents, at Pine Elementary');
assertEquals(result6.name, 'Aaron and Eva', 'Name should be Aaron and Eva');
assertEquals(result6.role, 'parents', 'Role should be parents');
assertEquals(result6.anchor_type, 'place', 'Anchor type should be place');
assertEquals(result6.anchor_value, 'Pine Elementary', 'Anchor value should be Pine Elementary');

// Test 7: Semicolon for note
console.log('\nTest 7: Semicolon for note');
const result7 = parseMemoryInput('Remember Mike, barista, at Starbucks; likes jazz music');
assertEquals(result7.name, 'Mike', 'Name should be Mike');
assertEquals(result7.note, 'likes jazz music', 'Note should be likes jazz music');

// Test 8: Just name and role, no anchor
console.log('\nTest 8: Just name and role, no anchor');
const result8 = parseMemoryInput('Remember Lisa, dentist');
assertEquals(result8.name, 'Lisa', 'Name should be Lisa');
assertEquals(result8.role, 'dentist', 'Role should be dentist');
assertEquals(result8.anchor_type, null, 'Anchor type should be null');

// Test 9: Case insensitive "Remember"
console.log('\nTest 9: Case insensitive "Remember"');
const result9 = parseMemoryInput('remember Bob, at City Hall');
assertEquals(result9.name, 'Bob', 'Should handle lowercase "remember"');
assertEquals(result9.anchor_value, 'City Hall', 'Anchor value should be City Hall');

// Test 10: Validation - valid memory
console.log('\nTest 10: Validation - valid memory');
const validation1 = validateMemory({ name: 'John', role: 'teacher', anchor_type: 'place', anchor_value: 'School', note: null });
assertEquals(validation1.valid, true, 'Valid memory should pass validation');

// Test 11: Validation - missing name
console.log('\nTest 11: Validation - missing name');
const validation2 = validateMemory({ name: '', role: 'teacher', anchor_type: 'place', anchor_value: 'School', note: null });
assertEquals(validation2.valid, false, 'Memory without name should fail validation');
assertTrue(validation2.errors.length > 0, 'Should have error messages');

// Test 12: Part of pattern
console.log('\nTest 12: "part of" pattern');
const result10 = parseMemoryInput('Remember Emma, part of running club');
assertEquals(result10.name, 'Emma', 'Name should be Emma');
assertEquals(result10.anchor_type, 'group', 'Anchor type should be group');
assertEquals(result10.anchor_value, 'running club', 'Anchor value should be running club');

// Test 13: Extract name and role helper
console.log('\nTest 13: Extract name and role helper');
const { name, role } = extractNameAndRole('John Smith, engineer');
assertEquals(name, 'John Smith', 'Name should be John Smith');
assertEquals(role, 'engineer', 'Role should be engineer');

// Test 14: Find preposition helper
console.log('\nTest 14: Find preposition helper');
const prepInfo = findPreposition('Jennifer at the store');
assertEquals(prepInfo.preposition, 'at', 'Should find "at" preposition');
assertTrue(prepInfo.index > 0, 'Should have valid index');

// Summary
console.log('\n' + '='.repeat(50));
console.log(`Tests passed: ${testsPassed}`);
console.log(`Tests failed: ${testsFailed}`);
console.log('='.repeat(50));

if (testsFailed === 0) {
    console.log('All tests passed! ✓');
    process.exit(0);
} else {
    console.log('Some tests failed! ✗');
    process.exit(1);
}
