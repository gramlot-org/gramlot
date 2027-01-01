import {chartMessages} from './chart-messages.js';

/**
 * The column syntax of a chart type, checked against the chart parameters before any engine reads the data.
 * The syntax lives in the type descriptor (`chart-types/*.js`); this module only reads it.
 */

/** A chart configuration that does not match the syntax of its type. `diagnosis` carries the structured reasons. */
export class ChartSyntaxError extends TypeError {
    constructor(diagnosis) {
        super(diagnosis.message);
        this.name = 'ChartSyntaxError';
        this.diagnosis = diagnosis;
    }
}

function list(names) { return names.join(', '); }

function fail(type, role, message, expected, received, fix) {
    throw new ChartSyntaxError({type:type.id, role:role ? role.name : null, message, expected, received, fix});
}

/** Selected measures from `valueFields`: comma-separated, distinct, nonempty codes, or none. */
function selectedMeasures(type, structure, tr) {
    const selection = structure.getItem('valueFields');
    if (selection !== null && selection !== undefined && typeof selection !== 'string') {
        fail(type, null, tr('valueFields requires comma-separated codes or null'), tr('comma-separated column codes'), String(selection),
            tr('Pass the measures as one string, for example "open,high,low,close".'));
    }
    const fields = selection ? selection.split(',') : [];
    if (fields.some(field => !field) || new Set(fields).size !== fields.length) {
        fail(type, null, tr('valueFields requires distinct nonempty fields'), tr('distinct column codes'), selection,
            tr('Remove the empty or repeated codes from valueFields.'));
    }
    return fields;
}

function checkMeasures(type, roles, fields, tr) {
    const [first] = roles;
    if (first.count === 'many') {
        if (first.required && !fields.length) fail(type, first, tr('The chart type {chart} needs at least one measure.', {chart:tr(type.label)}),
            tr('one or more measures'), tr('none'), tr('Choose at least one numeric column as measure.'));
        return;
    }
    const names = roles.map(role => role.name);
    const expected = roles.length === 1 ? tr('one measure') : tr('{count} measures in the order {roles}', {count:roles.length, roles:list(names)});
    if (fields.length < roles.length) {
        const missing = roles[fields.length];
        fail(type, missing, tr('The chart type {chart} needs {expected}; received {count}.',
            {chart:tr(type.label), expected, count:fields.length}), expected, list(fields) || tr('none'),
            roles.length === 1 ? tr('Choose one numeric column as measure.') : tr('Choose a column for {roles}.', {roles:list(names.slice(fields.length))}));
    }
    if (fields.length > roles.length) {
        fail(type, null, tr('The chart type {chart} takes {expected}; received {count}: {fields}.',
            {chart:tr(type.label), expected, count:fields.length, fields:list(fields)}), expected, list(fields),
            tr('Remove {fields} from the measures.', {fields:list(fields.slice(roles.length))}));
    }
}

/**
 * Check the chart parameters against the syntax of `type` and return the selected measures.
 * Missing required columns, measures in excess or missing, repeated codes and a second dimension equal to the first are errors.
 * A parameter the type does not declare is not read, as `valueFields` for the 2D map: a configuration shared by
 * several types (chartPane) keeps the values of the other types.
 */
export function checkChartSyntax(type, structure, doc) {
    const tr = chartMessages(doc);
    for (const role of type.syntax) {
        if (role.parameter === 'valueFields' || !role.required) continue;
        const value = structure.getItem(role.parameter);
        if (typeof value !== 'string' || !value) {
            const caption = tr(role.caption);
            fail(type, role, tr('The chart type {chart} needs {role} ({parameter}).',
                {chart:tr(type.label), role:caption, parameter:role.parameter}),
                tr('a column for {role}', {role:caption}), tr('none'),
                tr('Choose a column for {roles}.', {roles:caption}) + ' ' + tr(role.doc));
        }
    }
    const second = type.syntax.find(role => role.parameter === 'secondCaptionField');
    if (second && structure.getItem('secondCaptionField') === structure.getItem('captionField')) {
        const first = type.syntax[0];
        fail(type, second, tr('The chart type {chart} needs {second} different from {first}.',
            {chart:tr(type.label), second:tr(second.caption), first:tr(first.caption)}),
            tr('two different columns'), structure.getItem('captionField'),
            tr('Choose another column for {role}.', {role:tr(second.caption)}));
    }
    const roles = type.syntax.filter(role => role.parameter === 'valueFields');
    if (!roles.length) return [];
    const fields = selectedMeasures(type, structure, tr);
    checkMeasures(type, roles, fields, tr);
    return fields;
}
