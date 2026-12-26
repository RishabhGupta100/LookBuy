# LookBuy design instructions

The owner's own words, kept as given. Read this before any UI change.

1. The website should not look like AI slop.
2. Act as the senior web designer.
3. The website should be minimalist and lightweight, and should feel fast.
4. UI/UX DESIGN POLISH AND INTERACTION GUIDELINES
Your objective is to build interfaces that look professionally designed, polished, consistent, modern, and production-ready. The website must never look like a generic AI-generated or template-based application.
Follow these guidelines whenever creating, modifying, or improving any frontend interface.
1. Design Consistency and Visual Hierarchy

* Follow a consistent spacing system throughout the application. Prefer an 8px-based spacing scale (4px for smaller adjustments).
* Maintain consistent padding, margins, gaps, and alignment across components.
* Use a limited and intentional color palette.
* Keep shades within the same color family and maintain consistent hue relationships.
* Avoid unnecessary gradients, colors, decorations, and visual effects.
* Use gradients strategically, preferably subtle gradients rather than generic linear gradients.
* Establish a clear typography hierarchy using consistent font sizes, weights, and line heights.
* Ensure small text remains readable.
* Never allow button text to wrap unexpectedly.
* Use recognizable logos and icons wherever they improve recognition.
* Use whitespace intentionally to separate content and establish hierarchy.
* Group related cards and information together.
* Give individual spending categories, data groups, and content sections sufficient visual separation.
* Avoid excessive alignment guides, borders, and decorative lines.

2. Professional Layout and Component Structure

* Prioritize the most important actions and information at the top of the interface.
* Remove redundant information and unnecessary UI elements.
* Avoid displaying the same information in multiple places.
* Remove unnecessary welcome banners and oversized introductory sections.
* Prefer clean top navigation when a sidebar is not necessary.
* Do not use a sidebar just because it is common in dashboard templates.
* Group related cards logically.
* Use appropriate card stacking and spacing.
* Ensure graphs and charts provide useful context, labels, and details.
* Keep layouts balanced and visually organized.
* Use responsive layouts across desktop, tablet, and mobile.
* Never allow unintended horizontal scrolling.

3. Micro-interactions and Animations
Animations should make the interface feel responsive and physical, not distracting.
Implement the following interactions where appropriate:
Filter Reflow
When filters change, smoothly animate cards into their new positions instead of making them jump abruptly.
Spotlight Border
Create a subtle animated border highlight that follows the user's cursor along the edges of a card.
Bottom Sheet Spring
Bottom sheets should use spring-like animations, with a slight overshoot followed by a natural settling motion.
Floating Labels
Input labels should smoothly shrink and move above the input when the user starts typing or when the field receives focus.
Sticky Header Shrink
Headers should smoothly become more compact as the user scrolls down and return to their original size when scrolling back up.
Accordion Glide
Accordion sections should expand and collapse smoothly. Content below them should move naturally without abrupt jumps.
Badge Pop
Notification badges and counters should appear with a subtle spring or bounce animation.
Staggered Scroll Reveal
Reveal content progressively as the user scrolls. Elements should fade in and move slightly upward, with small delays between successive elements.
OTP Auto-Advance
OTP inputs should automatically move focus to the next digit after a valid digit is entered. Support backspace navigation, pasting complete OTPs, and keyboard accessibility.
Underline Sweep
Navigation tabs should have an animated underline that smoothly moves between active tabs rather than appearing and disappearing instantly.
4. Animation Quality Standards

* Prefer natural spring and ease-based transitions over mechanical linear animations.
* Use appropriate easing curves for different interactions.
* Keep animations smooth and maintain at least 24 FPS.
* Avoid unnecessary animations on every component.
* Use short, purposeful transitions.
* Avoid layout shifts and flickering.
* Fade overlapping elements as a single visual group when appropriate.
* Ensure highlights and decorative effects can extend slightly beyond text boundaries when the design requires it.
* Respect reduced-motion accessibility preferences.
* Avoid animations that interfere with usability or performance.

5. Forms and Input Experience

* Use floating labels where appropriate.
* Maintain clear focus states for all interactive elements.
* Never remove the default accessibility focus ring without providing an equally visible alternative.
* Implement smooth input transitions.
* Ensure validation messages are understandable.
* Make OTP inputs support automatic focus movement, paste, deletion, and keyboard navigation.
* Ensure forms remain usable on mobile devices.

6. Scrolling and Responsive Behaviour

* Use appropriate viewport units such as svh for mobile layouts to avoid unwanted viewport jumps when browser controls appear or disappear.
* Prevent accidental horizontal overflow.
* Ensure sticky elements behave consistently.
* Make scroll-based animations performant.
* Test layouts at different viewport sizes.
* Ensure modals, dropdowns, bottom sheets, and navigation menus work properly on touch devices.

7. Visual Details and Finishing Touches

* Use subtle shadows rather than excessive dark shadows.
* Tint shadows to complement colored backgrounds where appropriate.
* Keep borders, radii, and shadow styles consistent.
* Allow decorative highlights to extend beyond text when visually appropriate.
* Position quotation marks outside the text block when designing editorial quote components.
* Use recognizable brand logos instead of generic placeholders when available.
* Communicate urgency through clear wording, hierarchy, and contextual messaging rather than relying exclusively on red colors.
* Add meaningful hover, active, disabled, loading, and focus states.
* Avoid unnecessary visual clutter.

8. Dashboard and Data Visualization Design
When building dashboards:

* Prioritize important metrics and primary actions.
* Avoid displaying unnecessary financial or account information.
* Remove redundant rows and cards.
* Give spending categories and other data groups appropriate visual separation.
* Use clear charts with labels, legends, tooltips, and contextual information.
* On hovering over actions, provide useful contextual information where appropriate.
* Use consistent card dimensions and alignment.
* Ensure the dashboard has a clear visual hierarchy.

9. SEO and Website Metadata
Every public-facing website must include:

* Appropriate page titles.
* Meta descriptions.
* Relevant Open Graph metadata.
* Social sharing preview images.
* Appropriate favicon and application icons.
* Correct viewport metadata.
* Meaningful semantic HTML.
* Appropriate heading hierarchy.

Ensure social sharing previews display the correct title, description, and image.
10. Code Quality and Engineering Standards

* Use the existing project architecture and conventions.
* Use the established design system rather than introducing unrelated styles.
* Reuse existing components wherever possible.
* Maintain consistent design tokens for colors, typography, spacing, shadows, and radii.
* Avoid unnecessary dependencies.
* Avoid duplicated CSS and conflicting styles.
* Implement animations efficiently.
* Prevent unnecessary re-renders.
* Ensure accessibility and keyboard navigation.
* Do not sacrifice functionality for appearance.
* Preserve existing business logic and application behaviour.
* Never remove working features simply to simplify the interface.

11. Mandatory Design Review Before Completion
Before considering any UI task complete:

1. Inspect the entire page, not just the component being modified.
2. Identify inconsistent spacing, alignment, typography, colors, and component sizing.
3. Remove unnecessary visual elements.
4. Verify the visual hierarchy and placement of primary actions.
5. Check hover, focus, active, disabled, loading, and error states.
6. Test animations and transitions.
7. Check mobile and desktop layouts.
8. Verify there is no unintended horizontal scrolling.
9. Check browser console errors and animation performance.
10. Verify that all existing functionality still works.

Do not claim that the interface is polished until these checks have been completed.
FINAL PRINCIPLE
Do not blindly add animations, gradients, shadows, or decorative effects to make an interface look modern.
Every design decision must have a purpose.
The result should feel like a carefully designed product created by an experienced product designer and frontend engineer, not a website assembled from generic AI-generated components.
use methods like:
1) filter reflow
2) spotlight bordeer
3) bottom sheet spring
4) floating label
5)sticky header shrink
6) accordion glide
7) badge pop
8) scroll reveal stagger
9) underline sweep
