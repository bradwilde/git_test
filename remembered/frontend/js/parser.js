/**
 * Natural-language parser for "Remembered" app
 * Parses input like: "Remember [Name], [role], [at/from/in] [Anchor], [note]"
 */

const PREPOSITIONS = ['at', 'from', 'in', 'part of', 'with', 'related to'];
const RELATION_KEYWORDS = ['neighbor', 'class', 'grade', 'community', 'team', 'club', 'group', 'church', 'school'];
const CITY_INDICATORS = ['city', 'town', 'village', 'county'];

/**
 * Main parser function
 * @param {string} input - Raw input text
 * @returns {Object} Parsed memory object with fields: name, role, anchor_type, anchor_value, note
 */
function parseMemoryInput(input) {
    if (!input || typeof input !== 'string') {
        return null;
    }

    // Normalize input: trim and collapse whitespace
    input = input.trim().replace(/\s+/g, ' ');

    // Remove "Remember " prefix if present (case-insensitive)
    const rememberMatch = input.match(/^remember\s+/i);
    if (rememberMatch) {
        input = input.substring(rememberMatch[0].length);
    }

    // Initialize result object
    const result = {
        name: '',
        role: null,
        anchor_type: null,
        anchor_value: null,
        note: null
    };

    // Check for semicolon - everything after it is a note
    const semicolonIndex = input.indexOf(';');
    let mainPart = input;
    if (semicolonIndex !== -1) {
        result.note = input.substring(semicolonIndex + 1).trim();
        mainPart = input.substring(0, semicolonIndex).trim();
    }

    // Find preposition markers to split the input
    const prepInfo = findPreposition(mainPart);

    if (prepInfo) {
        // Split: before preposition and after preposition
        const beforePrep = mainPart.substring(0, prepInfo.index).trim();
        const afterPrep = mainPart.substring(prepInfo.index + prepInfo.preposition.length).trim();

        // Parse the part before preposition for name and role
        const { name, role } = extractNameAndRole(beforePrep);
        result.name = name;
        result.role = role;

        // Parse the part after preposition for anchor
        const { anchor_type, anchor_value, note } = extractAnchor(prepInfo.preposition, afterPrep);
        result.anchor_type = anchor_type;
        result.anchor_value = anchor_value;

        // Combine notes if we found one after the anchor
        if (note) {
            result.note = result.note ? `${note}. ${result.note}` : note;
        }
    } else {
        // No preposition found - check for relation keywords
        const relationInfo = findRelationKeyword(mainPart);

        if (relationInfo) {
            const beforeRelation = mainPart.substring(0, relationInfo.index).trim();
            const { name, role } = extractNameAndRole(beforeRelation);
            result.name = name;
            result.role = role;
            result.anchor_type = 'relation';
            result.anchor_value = relationInfo.context;
        } else {
            // Just name and possibly role, rest is note
            const parts = splitByComma(mainPart);
            result.name = parts[0].trim();

            if (parts.length > 1) {
                result.role = parts[1].trim();
            }

            if (parts.length > 2) {
                result.note = parts.slice(2).join(', ').trim();
            }
        }
    }

    return result;
}

/**
 * Find the first preposition in the text
 * @param {string} text
 * @returns {Object|null} { preposition, index }
 */
function findPreposition(text) {
    const lowerText = text.toLowerCase();
    let earliestIndex = -1;
    let foundPrep = null;

    for (const prep of PREPOSITIONS) {
        const index = lowerText.indexOf(` ${prep} `);
        if (index !== -1 && (earliestIndex === -1 || index < earliestIndex)) {
            earliestIndex = index + 1; // +1 to skip the leading space
            foundPrep = prep;
        }
    }

    if (foundPrep) {
        return { preposition: foundPrep, index: earliestIndex };
    }
    return null;
}

/**
 * Find relation keywords in text
 * @param {string} text
 * @returns {Object|null} { keyword, index, context }
 */
function findRelationKeyword(text) {
    const lowerText = text.toLowerCase();

    for (const keyword of RELATION_KEYWORDS) {
        const index = lowerText.indexOf(keyword);
        if (index !== -1) {
            // Extract some context around the keyword
            const context = text.substring(index).trim();
            return { keyword, index, context };
        }
    }

    return null;
}

/**
 * Extract name and role from text before preposition
 * @param {string} text
 * @returns {Object} { name, role }
 */
function extractNameAndRole(text) {
    const parts = splitByComma(text);

    let name = '';
    let role = null;

    if (parts.length >= 1) {
        name = parts[0].trim();
    }

    if (parts.length >= 2) {
        role = parts[1].trim();
    }

    return { name, role };
}

/**
 * Extract anchor information based on preposition
 * @param {string} preposition
 * @param {string} text - Text after the preposition
 * @returns {Object} { anchor_type, anchor_value, note }
 */
function extractAnchor(preposition, text) {
    let anchor_type = null;
    let anchor_value = '';
    let note = null;

    // Split by comma to separate anchor from note
    const parts = splitByComma(text);
    anchor_value = parts[0].trim();

    if (parts.length > 1) {
        note = parts.slice(1).join(', ').trim();
    }

    // Determine anchor_type based on preposition
    const lowerValue = anchor_value.toLowerCase();

    switch (preposition) {
        case 'at':
            anchor_type = 'place';
            break;

        case 'from':
            // Check if it looks like a city/place
            const isCity = CITY_INDICATORS.some(indicator => lowerValue.includes(indicator));
            anchor_type = isCity ? 'place' : 'organization';
            break;

        case 'in':
        case 'part of':
            // Could be group or relation
            anchor_type = 'group';
            break;

        case 'with':
        case 'related to':
            anchor_type = 'relation';
            break;

        default:
            anchor_type = null;
    }

    return { anchor_type, anchor_value, note };
}

/**
 * Split text by comma, respecting quoted strings
 * @param {string} text
 * @returns {Array<string>}
 */
function splitByComma(text) {
    const parts = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (char === '"' || char === "'") {
            inQuotes = !inQuotes;
            current += char;
        } else if (char === ',' && !inQuotes) {
            if (current.trim()) {
                parts.push(current.trim());
            }
            current = '';
        } else {
            current += char;
        }
    }

    if (current.trim()) {
        parts.push(current.trim());
    }

    return parts;
}

/**
 * Validate parsed memory object
 * @param {Object} memory
 * @returns {Object} { valid: boolean, errors: Array<string> }
 */
function validateMemory(memory) {
    const errors = [];

    if (!memory) {
        errors.push('Memory object is null or undefined');
        return { valid: false, errors };
    }

    if (!memory.name || memory.name.trim() === '') {
        errors.push('Name is required');
    }

    const validAnchorTypes = ['place', 'organization', 'relation', 'group', 'interest', null];
    if (memory.anchor_type && !validAnchorTypes.includes(memory.anchor_type)) {
        errors.push(`Invalid anchor_type: ${memory.anchor_type}`);
    }

    return {
        valid: errors.length === 0,
        errors
    };
}

// Export for use in other modules (and testing)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        parseMemoryInput,
        validateMemory,
        findPreposition,
        extractNameAndRole,
        extractAnchor
    };
}
