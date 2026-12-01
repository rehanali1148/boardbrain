# AKU-EB new-syllabus Mathematics (Science Group) and Computer Science model papers, Paper I.
def rep(*parts):
    out = []
    for name, n in parts: out += [name] * n
    return out

PAPERS = [
 dict(pid='MAT9-2027', file=None, grade=9, subject='Mathematics', year=2027, image_only=True,
  answers='ADACB AACDA BAABC CBDBD -BBBA BDACB DABDD BABAB DDBDD',
  chapters=rep(('Sets Theory',3),('Functions and Graphs',3),('Factorisation',7),('Algebraic Manipulation',4),('Linear Equations and Inequalities',7),('Vectors',3),('Introduction to Coordinate Geometry',5),('Loci',3),('Similar Figures',3),('Geometric Properties of Regular Polygon',3),('Introduction to Trigonometry',4))),
 dict(pid='MAT10-2027', file=None, grade=10, subject='Mathematics', year=2027, image_only=True,
  answers='DCBDC ABAAB CCBBC CBAAA BC-BD ABABC BA--B BDA-B BBDAA',
  chapters=rep(('Quadratic Equations',7),('Plotting and Interpreting Graphs',2),('Complex Numbers',7),('Matrices and Determinants',7),('Application of Trigonometry',7),('Circles',3),('Practical Geometry',1),('Basic Statistics',6),('Probability',5))),
 dict(pid='COM9-2026', file='computer-science-model-paper-ix-paper-i_-20261027062801', grade=9, subject='Computer Science', year=2026,
  answers='DCDDC DC-CC A--BB C-DDA BBBAA AB-CD A-ABB ADC-C',
  chapters=rep(('The Computer System',7),('Computational Thinking and Algorithms',6),('Programming Fundamentals (JavaScript, HTML & CSS)',9),('Data and Analysis',7),('Applications of Computer Science',5),('Impact of Computing',3),('Entrepreneurship in the Digital Age',3)),
  figures=[15],
  over={
   6:('Consider the given properties. • Every node is connected with other nodes. • It is the most reliable network topology. • It is the most expensive topology. Based on the given properties, the network topology is identified as',None),
   11:('Consider the given algorithm. Step 1: Start. Step 2: A = 5. Step 3: B = 4. Step 4: C = A % B. Step 5: X = C + B. Step 6: B = B - 3. Step 7: IF B ≥ 1 THEN GOTO Step 4. Step 8: Output X. Step 9: Stop. The output of the given algorithm is',None),
   14:(None,['I and II','I and III','II and IV','III and IV']),
   15:('Consider the given image of a web page showing a table with the headings Name, Address and Contact Number. The HTML code that should complete the table (inside <table> ... </table>) is',['<th><h3>Name</h3><h3>Address</h3><h3>Contact Number</h3></th>','<tr><th>Name</th><th>Address</th><th>Contact Number</th></tr>','<th><tr>Name</tr><tr>Address</tr><tr>Contact Number</tr></th>','<tr><col>Name</col><col>Address</col><col>Contact Number</col></tr>']),
   16:('An image is to be inserted in a web page: the file is flower.jpg, the alternative text is "Flower Picture", the width and height are 100 pixels, and a solid black border 3 pixels thick surrounds it. The HTML code to insert it is',['<img src="flower" alt="Flower Picture" width="100" height="100" style="border:3px solid black">','<alt="Flower Picture" img src="flower.jpg" width="100" height="100" style="border:3px solid black">','<img src="flower.jpg" alt="Flower Picture" width="100" height="100" style="border:3px solid black">','<style="border:3px solid black" img src="flower.jpg" alt="Flower Picture" width="100" height="100">']),
   18:('The line "Visit BBC News Urdu for latest news in Urdu." is written in a web page; clicking BBC News Urdu should open https://www.bbc.com/urdu. The HTML code for this line is',['<p>Visit<"BBC News Urdu">a href=https://www.bbc.com/urdu</a>for latest news in Urdu.</p>','<p>Visit <"https://www.bbc.com/urdu"> a href=BBC News Urdu</a> for latest news in Urdu.</p>','<p>Visit <a href = "BBC News Urdu"> https://www.bbc.com/urdu </a> for latest news in Urdu.</p>','<p>Visit <a href = "https://www.bbc.com/urdu">BBC News Urdu</a> for latest news in Urdu.</p>']),
   19:('A text is to be displayed in italic style, green colour and a font size of 20px. The HTML code to do this through inline CSS is',['<p style="italic; green; size: 20;">Welcome!</p>','<p style="font: green 20px italic;">Welcome!</p>','<p style="font-color: green; style: italic; size: 20px;">Welcome!</p>','<p style="font-style: italic; color: green; font-size: 20px;">Welcome!</p>']),
   20:("The JavaScript code that uses the prompt( ) function to ask for the user's name and store it in a variable is",['var name = prompt("What is your name?");','prompt("What is your name?", name);','name = prompt("Enter your name:");','var name = prompt;']),
   22:('A web page shows the sentence "This is an Important paragraph." in the Courier New font, with the word Important in bold italics. The HTML code to show this sentence is',["<p This is an <b><I>Important</I></b> paragraph</p> style=\"font-family:'Courier New' \">","<p style=\"font-family:'Courier New' \">This is an <b><I>Important</I></b> paragraph.</p>","<p style=\"font-family:'Courier New' \">This is an <b><I>Important<\\b><\\I> paragraph.<\\p>","<p style:\"font-family='Courier New' \">This is an <b><I>Important</I></b> paragraph.</p>"]),
   26:("An educational institution tracks students' exam scores, attendance rates and feedback on course content and students' experiences. The scores and attendance are numerical, whereas feedback includes open-ended responses. Considering the given situation, data can be classified as",['Quantitative: exam scores; qualitative: feedback responses','Quantitative: attendance rates; qualitative: exam scores',"Quantitative: feedback responses; qualitative: students' experiences","Quantitative: students' experiences; qualitative: attendance rates"]),
   40:(None,['SWOT to assess internal financial risks.','reverse engineering to reduce bot speed.','SCAMPER to evolve chatbot functionalities.',"trend analysis to copy what's already successful."]),
  }),
 dict(pid='COM10-2027', file='computer-science-model-paper-x-paper-i-20261027063648', grade=10, subject='Computer Science', year=2027,
  answers='DBCB- ACCC- AAB-D ABBBC DBDAA DACCC DBCBD DBBCA',
  chapters=rep(('Number Systems and Encoding Schemes',4),('Computational Thinking and Algorithms',7),('Programming in JavaScript',8),('Data and Analysis',4),('Security, Privacy and Data Integrity',6),('Digital Literacy',7),('Entrepreneurship in the Digital Age',4)),
  figures=[],
  over={
   3:('The equivalent decimal (denary) number of the binary number 101101₂ is',['18₁₀','44₁₀','45₁₀','63₁₀']),
   4:("The 2's complement of the binary number 01101000₂ is",['10010111₂','10011000₂','10010110₂','01101001₂']),
  }),
]

# Old-syllabus (2022) Mathematics model papers "2023 and onwards". Only questions on a topic that the 2025
# syllabus teaches in the same class are kept ('-' = another class's topic now, dropped from the syllabus, or unclear).
X='Sets Theory'
PAPERS += [
 dict(pid='MAT9-2023', file=None, grade=9, subject='Mathematics', year=2023, image_only=True,
  answers='ADA-B DAD-- DBBAA DBDCD BDCDB DDD-- ----- ----C CD---',
  chapters=[X,X,X,X,'Functions and Graphs',X,'Real Numbers','Real Numbers',X,X,'Real Numbers','Logarithms','Logarithms','Logarithms','Logarithms',
   'Algebraic Manipulation','Algebraic Manipulation','Real Numbers','Algebraic Manipulation','Algebraic Manipulation','Real Numbers']
   + ['Factorisation']*7 + [X]*11 + ['Similar Figures']*3 + [X]*3),
 dict(pid='MAT10-2023', file=None, grade=10, subject='Mathematics', year=2023, image_only=True,
  answers='BABBD A---- ----- ----- ADDDB C--DB BACBB ACDBB ACCCB',
  chapters=['Basic Statistics']*6 + ['Quadratic Equations']*14 + ['Plotting and Interpreting Graphs']*2 + ['Quadratic Equations']*6
   + ['Application of Trigonometry']*10 + ['Circles']*7),
]
for P in PAPERS:
    assert len(P['chapters']) == (45 if P['subject'] == 'Mathematics' else 40), (P['pid'], len(P['chapters']))
    assert len(P['answers'].replace(' ', '')) == len(P['chapters']), P['pid']
