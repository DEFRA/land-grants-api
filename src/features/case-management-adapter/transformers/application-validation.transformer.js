/**
 * @import { CaseManagementValidationResponse, StatusComponent, HeadingComponent, ParagraphComponent, DetailsComponent, ValidationComponent, DetailsSummaryItem } from '~/src/features/case-management-adapter/case-management-adapter.d.js'
 * @import { ApplicationValidationRun, ActionResult, RuleResult } from '~/src/features/application/application.d.js'
 * @import { ExplanationSection } from '~/src/features/available-area/explanations.d.js'
 */

const DETAILS_SUMMARY_TEXT_CLASSES = 'govuk-details__summary-text'
const LEVEL_3 = 3

/**
 * Creates a heading component
 * @param {string} text - The heading text
 * @param {number} level - The heading level
 * @param {string} [id] - Optional id for the heading
 * @returns {HeadingComponent}
 */
const createHeadingComponent = (text, level, id) => {
  return {
    component: 'heading',
    text,
    level,
    id: id ?? undefined
  }
}

/**
 * Creates a paragraph component
 * @param {string} text - The paragraph text
 * @returns {ParagraphComponent | null}
 */
const createParagraphComponent = (text) => {
  if (text === '') {
    return null
  }

  return {
    component: 'paragraph',
    text
  }
}

/**
 * Creates a status component (Passed/Failed)
 * @param {boolean} hasPassed - Whether the check has passed
 * @returns {StatusComponent} - Status component with appropriate text and color
 */
const createStatusComponent = (hasPassed) => {
  return {
    classes: 'govuk-!-margin-left-8',
    component: 'status',
    text: hasPassed ? 'Passed' : 'Failed',
    colour: hasPassed ? 'green' : 'red'
  }
}

/**
 * Creates a details component
 * @param {string} text - The summary text
 * @param {ValidationComponent[]} items - Items to display in the details (content)
 * @param {string} [classes] - CSS classes for the summary text (defaults to 'govuk-details__summary-text')
 * @param {DetailsSummaryItem[]} [summaryItems] - Additional items to display in summary (e.g., status badges)
 * @returns {DetailsComponent}
 */
const createDetailsComponent = (
  text,
  items,
  classes = DETAILS_SUMMARY_TEXT_CLASSES,
  summaryItems = []
) => ({
  component: 'details',
  summaryItems: [{ text, classes }, ...summaryItems],
  items
})

/**
 * Creates a calculation explanation details component
 * @param {string} title - The summary text naming the calculation
 * @param {ExplanationSection[]} explanations - The calculation's explanations
 * @returns {DetailsComponent}
 */
const createExplanationDetails = (title, explanations) => {
  const items = explanations.flatMap((explanation) => [
    createParagraphComponent(explanation.title),
    ...explanation.content.map((line) => createParagraphComponent(line))
  ])

  return createDetailsComponent(
    title,
    items.filter((item) => item !== null)
  )
}

/**
 * Creates rule validation details component
 * @param {RuleResult} rule - The rule result
 * @returns {DetailsComponent}
 */
const createRuleDetails = (rule) => {
  const items = rule.explanations
    .flatMap((explanation) =>
      explanation.lines.map((line) => createParagraphComponent(line))
    )
    .filter((item) => item !== null)
  return createDetailsComponent(
    rule.description,
    items,
    DETAILS_SUMMARY_TEXT_CLASSES,
    [createStatusComponent(rule.passed)]
  )
}

/**
 * Creates action details component with all sub-components
 * @param {ActionResult} action - The action result
 * @returns {DetailsComponent}
 */
const createActionDetails = (action) => {
  /** @type {ValidationComponent[]} */
  const actionItems = []

  // Add available area explanation details
  if (action.availableArea) {
    const availableAreaDetails = createExplanationDetails(
      'Available area calculation explanation',
      action.availableArea.explanations
    )

    actionItems.push(availableAreaDetails)
  }

  if (action.availableLength) {
    const availableLengthDetails = createExplanationDetails(
      'Available length calculation explanation',
      action.availableLength.explanations
    )

    actionItems.push(availableLengthDetails)
  }

  for (const rule of action.rules) {
    actionItems.push(createRuleDetails(rule))
  }

  return createDetailsComponent(
    action.baseActionCode
      ? `${action.code} on base action ${action.baseActionCode}`
      : action.code,
    actionItems,
    DETAILS_SUMMARY_TEXT_CLASSES,
    [createStatusComponent(action.hasPassed)]
  )
}

/**
 * Transform the application validation run to case management format
 * @param {ApplicationValidationRun} applicationValidationRun - The application validation run to transform
 * @returns {CaseManagementValidationResponse | null} Array of validation components for case management
 */
export const applicationValidationRunToCaseManagement = (
  applicationValidationRun
) => {
  if (!applicationValidationRun) {
    return null
  }

  const parcelComponents = applicationValidationRun.parcelLevelResults.flatMap(
    (parcel) => [
      createHeadingComponent(
        `Parcel ID: ${parcel.sheetId} ${parcel.parcelId} checks`,
        LEVEL_3
      ),
      ...parcel.actions.map((action) => createActionDetails(action))
    ]
  )

  return [
    createHeadingComponent('Land parcel rules checks', 2, 'title'),
    ...parcelComponents
  ]
}
